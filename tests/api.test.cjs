const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loader: moduleLoader } = require('./load-ts.cjs');
process.env.NEXTAUTH_SECRET ||= 'synthetic-unit-test-secret';
// Route tests isolate throttling; the real store has concurrent local DB tests.
const loader = (mocks = {}) => moduleLoader({ '@/lib/rateLimitStore': { consumeBucket: async () => ({ count: 1, retryAfter: 1 }) }, ...mocks });
const load = loader();
const { readJson, ratingValue, mediaIdentity, passwordValue } = load('src/lib/validation/api.ts');
const request = body => new Request('http://127.0.0.1/api/test', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
test('rejects invalid bodies, including streamed oversized content without content-length', async () => {
  for (const body of ['null', '[]', '{']) await assert.rejects(readJson(request(body)));
  await assert.rejects(readJson(request('x'.repeat(20)), 10), error => error.status === 413);
  assert.deepEqual(await readJson(request({ rating: 8 })), { rating: 8 });
});
test('rating, media identity and bcrypt byte limits reject invalid input', () => {
  for (const value of [0, -1, 11, 1.5, null, '8', NaN]) assert.throws(() => ratingValue(value));
  assert.equal(ratingValue(10), 10);
  assert.deepEqual(mediaIdentity('tv', 123), { mediaType: 'tv', tmdbId: '123' });
  assert.throws(() => mediaIdentity('person', 123));
  assert.throws(() => mediaIdentity('movie', 'row-uuid'));
  assert.throws(() => passwordValue('Aa1!' + 'é'.repeat(35)));
});
test('ratings endpoint rejects bad values before any database write', async () => {
  const writes = [];
  const route = loader({ '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => ({ user: { id: 'alice' } }) }, '@/lib/prisma': { mediaRating: { upsert: async args => { writes.push(args); return args.create; } } } })('src/app/api/ratings/route.ts');
  for (const rating of [0, 11, 1.2, '5']) assert.equal((await route.POST(request({ mediaType: 'movie', tmdbId: 1, rating }))).status, 400);
  assert.equal(writes.length, 0);
  assert.equal((await route.POST(request({ mediaType: 'tv', tmdbId: 1, rating: 8 }))).status, 200);
  assert.equal(writes[0].create.tmdbId, '1');
});
test('discussion reads reject guests before reading the database', async () => {
  const mocked = loader({ '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => null }, 'next-auth/next': { getServerSession: async () => null }, '@/lib/prisma': {} });
  for (const file of ['src/app/api/discussion/route.ts', 'src/app/api/discussion/[messageId]/route.ts']) {
    assert.equal((await mocked(file).GET(new Request('http://127.0.0.1/api/discussion'), { params: { messageId: '1' } })).status, 401);
  }
});
test('public author selection excludes account credentials and email', () => {
  assert.deepEqual(load('src/lib/publicUser.ts').publicUserSelect, { id: true, username: true, image: true });
});
test('normalizes both provider genre shapes and preserves media identity', () => {
  const { normalizeMedia } = load('src/lib/helpers/normalizeMedia.ts');
  const a = normalizeMedia({ id: 123, genres: [{ id: 1, name: 'Drama' }], vote_average: 7.2 }, 'movie');
  const b = normalizeMedia({ id: 123, genres: 'Drama, Comedy', ratings: [{ Source: 'TMDB', Value: '1/10' }], vote_average: 8 }, 'tv');
  assert.deepEqual(a.genres, ['Drama']); assert.equal(a.tmdbId, '123');
  assert.deepEqual(b.genres, ['Drama', 'Comedy']); assert.equal(b.ratings[0].Value, '8.0/10');
});
test('watchlist conversion separates database row id from movie/TV identity', () => {
  const { watchlistToMediaDetail } = load('src/lib/helpers/typeConversion.ts');
  const a = watchlistToMediaDetail({ id: 'movie-row', tmdbId: '123', mediaType: 'movie', posterPath: 'https://image.tmdb.org/t/p/w500/poster.jpg' });
  const b = watchlistToMediaDetail({ id: 'tv-row', tmdbId: '123', mediaType: 'tv' });
  assert.equal(a.id, '123'); assert.equal(a.watchlistItemId, 'movie-row'); assert.equal(b.watchlistItemId, 'tv-row'); assert.equal(a.poster_path, '/poster.jpg');
});
test('OMDB quota failures keep stale data without marking the cache fresh', async () => {
  const savedFetch = global.fetch;
  let writes = 0;
  global.fetch = async () => Response.json({ Response: 'False', Error: 'Request limit reached!' });
  try {
    const getEnrichedMediaData = loader({ '@/lib/prisma': { cachedEnrichedMedia: { upsert: async () => { writes++; } } } })('src/lib/helpers/mediaEnrichment.ts').getEnrichedMediaData;
    const result = await getEnrichedMediaData({ id: 123, genres: [{ name: 'Drama' }], external_ids: { imdb_id: 'tt123' }, vote_average: 8 }, 'movie', { id: 'cache-row', tmdbId: '123', mediaType: 'movie', genres: 'Drama', plot: 'Last good plot', updatedAt: new Date('2020-01-01'), ratings: [{ Source: 'IMDb', Value: '7/10' }] });
    assert.equal(writes, 0); assert.equal(result.plot, 'Last good plot'); assert.equal(result.tmdbId, '123'); assert.deepEqual(result.genres, ['Drama']);
  } finally { global.fetch = savedFetch; }
});
test('JWT profile refresh ignores client-provided username and image', async () => {
  const original = process.env.NEXTAUTH_SECRET;
  process.env.NEXTAUTH_SECRET = 'synthetic-test-secret';
  try {
    const callbacks = loader({ '@/lib/prisma': { user: { findUnique: async () => ({ id: 'alice', username: 'Saved name', image: null, hashedPassword: 'test-hash' }) } } })('src/lib/auth.ts').authOptions.callbacks;
    const token = await callbacks.jwt({ token: {}, user: { id: 'alice' } });
    const refreshed = await callbacks.jwt({ token, trigger: 'update', session: { username: 'Injected name', image: 'https://attacker.test/image' } });
    assert.equal(refreshed.username, 'Saved name'); assert.equal(refreshed.image, null);
  } finally { if (original === undefined) delete process.env.NEXTAUTH_SECRET; else process.env.NEXTAUTH_SECRET = original; }
});
test('watchlist refresh rejects duplicate ids and malformed fields before a DB write', async () => {
  let writes = 0;
  const route = loader({ '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => ({ user: { id: 'owner' } }) }, '@/lib/prisma': {}, '@/lib/watchlistWrites': { refreshWatchlist: async () => { writes++; } } })('src/app/api/watchlists/[watchlistId]/route.ts');
  const item = { id: 'one', title: 'Movie', posterPath: '' };
  for (const mediaItems of [null, [null], [item, item], [{ ...item, ratings: [{ Source: 'IMDb', Value: {} }] }]]) {
    assert.equal((await route.PUT(request({ mediaItems }), { params: { watchlistId: 'list' } })).status, 400);
  }
  assert.equal(writes, 0);
});
test('TMDB request cancellation reaches the upstream fetch', async () => {
  const oldFetch = global.fetch;
  const oldKey = process.env.TMDB_API_KEY;
  process.env.TMDB_API_KEY = 'synthetic-test-key';
  let started;
  const ready = new Promise(resolve => { started = resolve; });
  global.fetch = async (url, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    started();
  });
  try {
    const api = loader()('src/lib/tmdb.ts');
    const controller = new AbortController();
    const pending = api.searchMedia('test', 'all', controller.signal);
    await ready; controller.abort();
    await assert.rejects(pending, error => error.name === 'AbortError');
  } finally {
    global.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.TMDB_API_KEY; else process.env.TMDB_API_KEY = oldKey;
  }
});
test('cancelling the AI response body aborts upstream generation without a second close', async () => {
  const oldKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = 'synthetic-test-key';
  let signal;
  try {
    const route = loader({ '@/lib/prisma': {}, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => ({ user: { id: 'owner' } }) }, '@/lib/groqClient': { streamMovieResponse: async function* (messages, upstreamSignal) {
      signal = upstreamSignal;
      yield 'First token';
      await new Promise((resolve, reject) => upstreamSignal.addEventListener('abort', () => reject(upstreamSignal.reason), { once: true }));
    } } })('src/app/api/ai/chat/route.ts');
    const response = await route.POST(request({ messages: [{ role: 'user', content: 'Test' }] }));
    const reader = response.body.getReader();
    assert.equal(new TextDecoder().decode((await reader.read()).value), 'First token');
    await reader.cancel();
    assert.equal(signal.aborted, true);
  } finally { if (oldKey === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = oldKey; }
});
test('watchroom change validates actions, media types, URLs and episode numbers', () => {
  const { watchroomChange } = loader()('src/lib/validation/watchroom.ts');
  for (const body of [{ clear: 'false' }, { clear: true, episodeOnly: true }, { episodeOnly: true, season: 0, episode: 1 }, { episodeOnly: true, season: 1, episode: '2' }, { mediaType: 'person', tmdbId: 123, title: 'Test' }, { mediaType: 'movie', tmdbId: 1, title: 'Test', posterPath: 'javascript:alert(1)' }]) assert.throws(() => watchroomChange(body));
  assert.deepEqual(watchroomChange({ episodeOnly: true, season: 2, episode: 3 }), { kind: 'episode', season: 2, episode: 3 });
  assert.equal(watchroomChange({ mediaType: 'tv', tmdbId: 123, title: 'Test' }).season, 1);
});
test('watchroom mutation routes reject malformed JSON without database access', async () => {
  const load = loader({ '@/lib/prisma': {}, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => ({ user: { id: 'owner' } }) } });
  for (const [file, method] of [['src/app/api/watchrooms/route.ts', 'POST'], ['src/app/api/watchrooms/[watchroomId]/route.ts', 'PATCH'], ['src/app/api/watchrooms/[watchroomId]/members/route.ts', 'POST']]) {
    assert.equal((await load(file)[method](request('{'), { params: { watchroomId: 'room' } })).status, 400);
  }
});
test('failed reset delivery clears only its own token and keeps a generic response', async () => {
  let saved;
  let cleanup;
  const oldLog = console.error;
  console.error = () => {};
  try {
    const route = loader({ '@/lib/prisma': { user: { findUnique: async () => ({ id: 'owner' }), update: async ({ data }) => { saved = data.resetToken; }, updateMany: async (args) => { cleanup = args; } } }, '@/lib/email': { sendEmail: async () => { throw new Error('Synthetic delivery failure'); } } })('src/app/api/forgot-password/route.ts');
    const response = await route.POST(new Request('http://127.0.0.1/api/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'owner@movievault.test' }) }));
    assert.equal(response.status, 200);
    assert.deepEqual(cleanup.where, { id: 'owner', resetToken: saved });
    assert.equal(cleanup.data.resetToken, null);
  } finally { console.error = oldLog; }
});
test('malformed notification input never marks every notification read', async () => {
  const writes = [];
  const route = loader({ '@/lib/prisma': { notification: { updateMany: async args => { writes.push(args); } } }, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => ({ user: { id: 'owner' } }) } })('src/app/api/notifications/read/route.ts');
  for (const body of ['{', { ids: 'wrong' }, { ids: [null] }, { ids: Array(101).fill('id') }]) assert.equal((await route.POST(request(body))).status, 400);
  assert.equal(writes.length, 0);
  assert.equal((await route.POST(new Request('http://127.0.0.1/api/test', { method: 'POST' }))).status, 200);
  assert.deepEqual(writes[0].where, { userId: 'owner' });
  assert.equal((await route.POST(request({ ids: ['one'] }))).status, 200);
  assert.deepEqual(writes[1].where, { userId: 'owner', id: { in: ['one'] } });
});
test('watchlist create and upvote reject invalid payloads before DB access', async () => {
  const load = loader({ '@/lib/prisma': {}, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => ({ user: { id: 'owner' } }) } });
  assert.equal((await load('src/app/api/watchlists/route.ts').POST(request({ title: ' '.repeat(3) }))).status, 400);
  assert.equal((await load('src/app/api/upvotes/route.ts').POST(request({ targetType: 'review', targetId: {} }))).status, 400);
});
test('rate limit storage failure returns 503 and blocks mutation rather than falling back to memory', async () => {
  const load = loader({ '@/lib/rateLimitStore': { consumeBucket: async () => { throw new Error('Synthetic unavailable storage'); } }, '@/lib/prisma': {}, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => ({ user: { id: 'owner' } }) } });
  const limiter = load('src/lib/rateLimit.ts');
  const result = await limiter.rateLimit('test', 5, 60000);
  assert.equal(result.ok, false); assert.equal(result.status, 503);
  const response = await load('src/app/api/ratings/route.ts').POST(request({ mediaType: 'movie', tmdbId: 1, rating: 5 }));
  assert.equal(response.status, 503); assert.equal(response.headers.get('retry-after'), '5');
});
test('rate limiter persists only a keyed digest and returns a bounded denial response', async () => {
  let captured;
  const limit = loader({ '@/lib/rateLimitStore': { consumeBucket: async (...args) => { captured = args; return { count: 6, retryAfter: 12 }; } } })('src/lib/rateLimit.ts');
  const result = await limit.rateLimit('login:private@example.test', 5, 60000);
  assert.match(captured[0], /^[a-f0-9]{64}$/);
  assert.equal(captured[0].includes('private'), false);
  assert.equal(result.ok, false); assert.equal(result.remaining, 0); assert.equal(result.retryAfter, 12);
});
test('multipart parsing has a streamed byte limit even without content-length', async () => {
  const { readFormData } = loader()('src/lib/validation/api.ts');
  const data = new FormData(); data.set('file', new File(['synthetic image bytes'], 'image.png', { type: 'image/png' }));
  const input = new Request('http://127.0.0.1/upload', { method: 'POST', body: data });
  const good = await readFormData(input.clone(), 1024);
  assert.equal(good.get('file').name, 'image.png');
  await assert.rejects(readFormData(input, 10), error => error.status === 413);
  await assert.rejects(readFormData(new Request('http://127.0.0.1/upload', { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=abc' }, body: 'invalid' }), 1024), error => error.status === 400);
});
test('oversized upload is rejected before parsing or contacting Cloudinary', async () => {
  let uploads = 0;
  const route = loader({ '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => ({ user: { id: 'owner' } }) }, cloudinary: { v2: { config() {}, uploader: { upload: async () => { uploads++; } } } } })('src/app/api/upload/route.tsx');
  const response = await route.POST(new Request('http://127.0.0.1/upload', { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=test', 'content-length': String(6 * 1024 * 1024) }, body: 'x' }));
  assert.equal(response.status, 413); assert.equal(uploads, 0);
});
test('message recovery merges pages without duplicates and ignores mismatched threads', async () => {
  const { recoverMessages, mergeMessages } = loader()('src/lib/helpers/watchroomMessages.ts');
  const oldFetch = global.fetch;
  let page = 0;
  const msg = id => ({ id, createdAt: '2026-01-01T00:00:00.000Z', content: id });
  const results = [];
  global.fetch = async () => Response.json({ thread: 'movie:1', messages: [msg(String(++page))], hasMore: page < 3 });
  try {
    await recoverMessages('room', 'movie:1', msg('0'), messages => results.push(...messages), new AbortController().signal);
    assert.deepEqual(results.map(message => message.id), ['1', '2', '3']);
    assert.deepEqual(mergeMessages([msg('2')], results).map(message => message.id), ['1', '2', '3']);
    global.fetch = async () => Response.json({ thread: 'tv:1', messages: [msg('4')], hasMore: false });
    await assert.rejects(recoverMessages('room', 'movie:1', msg('3'), () => assert.fail('must not merge another thread'), new AbortController().signal));
  } finally { global.fetch = oldFetch; }
});
test('Realtime token endpoint rejects guests before issuing credentials', async () => {
  const route = loader({ '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => null }, '@/lib/realtimeServer': { issueRealtimeSession: async () => assert.fail('guest token') } })('src/app/api/realtime/session/route.ts');
  assert.equal((await route.POST()).status, 401);
});
