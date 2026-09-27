const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, createHash } = require('node:crypto');
const { assertLocalEnvironment } = require('../../scripts/local-env.cjs');
assertLocalEnvironment(process.env);
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const { loader } = require('../load-ts.cjs');
const db = new PrismaClient();
const testRunIp = `synthetic-${randomUUID()}`;
test('local DB: a reset token has exactly one winner under concurrent requests; old sessions are rejected', async () => {
  const token = randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', '');
  const user = await db.user.create({ data: { email: `${randomUUID()}@movievault.test`, hashedPassword: await bcrypt.hash('OldLocal123!', 10), resetToken: createHash('sha256').update(token).digest('hex'), resetTokenExpiry: new Date(Date.now() + 60000) } });
  try {
    const auth = loader({ '@/lib/prisma': db })('src/lib/auth.ts').authOptions;
    const oldJwt = await auth.callbacks.jwt({ token: {}, user });
    const route = loader({ '@/lib/prisma': db })('src/app/api/reset-password/route.ts');
    const request = () => new Request('http://127.0.0.1:3000/api/reset-password', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': testRunIp }, body: JSON.stringify({ token, password: 'NewLocal123!' }) });
    const responses = await Promise.all([route.POST(request()), route.POST(request())]);
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 400]);
    const updated = await db.user.findUnique({ where: { id: user.id } });
    assert.equal(updated.resetToken, null);
    assert.equal(await bcrypt.compare('NewLocal123!', updated.hashedPassword), true);
    assert.deepEqual(await auth.callbacks.jwt({ token: oldJwt }), {});
  } finally { await db.user.delete({ where: { id: user.id } }); await db.$disconnect(); }
});
test('local DB: invited and removed members cannot read or write room messages', async () => {
  const owner = await db.user.create({ data: { email: `${randomUUID()}@movievault.test`, hashedPassword: 'synthetic-unused-hash' } });
  const guest = await db.user.create({ data: { email: `${randomUUID()}@movievault.test`, hashedPassword: 'synthetic-unused-hash' } });
  const room = await db.watchroom.create({ data: { title: 'Synthetic access test', creatorId: owner.id, members: { create: [{ userId: owner.id, accepted: true }, { userId: guest.id, accepted: false }] } } });
  try {
    const session = { user: { id: guest.id } };
    const load = loader({ '@/lib/prisma': db, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => session } });
    const messages = load('src/app/api/watchrooms/[watchroomId]/messages/route.ts');
    const context = { params: { watchroomId: room.id } };
    const request = () => new Request('http://127.0.0.1:3000/api/test', { method: 'POST', body: JSON.stringify({ content: 'Synthetic message' }) });
    assert.equal((await messages.POST(request(), context)).status, 403);
    assert.equal((await messages.GET(new Request('http://127.0.0.1:3000/api/test'), context)).status, 403);
    await db.watchroomMember.update({ where: { watchroomId_userId: { watchroomId: room.id, userId: guest.id } }, data: { accepted: true } });
    assert.equal((await messages.POST(request(), context)).status, 200);
    await db.watchroomMember.delete({ where: { watchroomId_userId: { watchroomId: room.id, userId: guest.id } } });
    assert.equal((await messages.GET(new Request('http://127.0.0.1:3000/api/test'), context)).status, 403);
  } finally {
    await db.watchroom.delete({ where: { id: room.id } });
    await db.user.deleteMany({ where: { id: { in: [owner.id, guest.id] } } });
    await db.$disconnect();
  }
});
test('local DB: concurrent watchlist additions deduplicate per media type and refresh rolls back as a unit', async () => {
  const owner = await db.user.create({ data: { email: `${randomUUID()}@movievault.test`, hashedPassword: 'synthetic-unused-hash' } });
  const list = await db.watchlist.create({ data: { title: 'Synthetic list', userId: owner.id } });
  const other = await db.watchlist.create({ data: { title: 'Synthetic other list', userId: owner.id } });
  const fields = { title: 'Original title', posterPath: '', overview: null, released: null, ratings: [] };
  try {
    const writes = loader({ '@/lib/prisma': db })('src/lib/watchlistWrites.ts');
    const item = { ...fields, mediaType: 'movie', tmdbId: '123' };
    const attempts = await Promise.allSettled(Array.from({ length: 6 }, () => writes.addWatchlistItem(list.id, owner.id, item)));
    assert.equal(attempts.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(attempts.filter(result => result.status === 'rejected' && result.reason.status === 409).length, 5);
    const movie = await db.watchlistMedia.findFirst({ where: { watchlistId: list.id } });
    const tv = await writes.addWatchlistItem(list.id, owner.id, { ...item, mediaType: 'tv' });
    assert.notEqual(movie.id, tv.id);
    await assert.rejects(db.watchlistMedia.create({ data: { ...item, watchlistId: list.id } }), error => error.code === 'P2002');
    const foreign = await writes.addWatchlistItem(other.id, owner.id, item);
    await assert.rejects(writes.refreshWatchlist(list.id, owner.id, [
      { ...fields, id: movie.id, title: 'Should roll back' },
      { ...fields, id: foreign.id },
    ]), error => error.status === 409);
    assert.equal((await db.watchlistMedia.findUnique({ where: { id: movie.id } })).title, 'Original title');
    assert.equal((await db.watchlist.findUnique({ where: { id: list.id } })).lastUpdated, null);
    await assert.rejects(writes.refreshWatchlist(list.id, 'not-the-owner', []), error => error.status === 403);
    await assert.rejects(writes.refreshWatchlist(list.id, owner.id, [{ ...fields, id: movie.id }]), error => error.status === 409);
    const updated = await writes.refreshWatchlist(list.id, owner.id, [{ ...fields, id: movie.id, title: 'Updated' }, { ...fields, id: tv.id }]);
    assert.ok(updated.lastUpdated instanceof Date);
    assert.equal(updated.mediaItems.find(item => item.id === movie.id).title, 'Updated');
  } finally {
    await db.watchlist.deleteMany({ where: { id: { in: [list.id, other.id] } } });
    await db.user.delete({ where: { id: owner.id } });
    await db.$disconnect();
  }
});
test('local Mailpit and DB: reset email delivers a usable single-use link without external delivery', async () => {
  const email = `${randomUUID()}@movievault.test`;
  const user = await db.user.create({ data: { email, hashedPassword: await bcrypt.hash('OldLocal123!', 10) } });
  try {
    const load = loader({ '@/lib/prisma': db });
    const forgot = load('src/app/api/forgot-password/route.ts');
    const reset = load('src/app/api/reset-password/route.ts');
    const req = (body) => new Request('http://127.0.0.1:3000/api/test', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': testRunIp }, body: JSON.stringify(body) });
    const response = await forgot.POST(req({ email }));
    assert.equal(response.status, 200);
    const search = await fetch(`http://127.0.0.1:55324/api/v1/search?query=${encodeURIComponent('to:' + email)}`);
    assert.equal(search.status, 200);
    const mailbox = await search.json();
    assert.equal(mailbox.messages.length, 1);
    const message = await (await fetch(`http://127.0.0.1:55324/api/v1/message/${mailbox.messages[0].ID}`)).json();
    const href = message.HTML.match(/href="([^"]+)"/)[1];
    const url = new URL(href);
    assert.equal(url.origin, 'http://127.0.0.1:3000');
    const token = url.searchParams.get('token');
    assert.equal(token.length, 64);
    const stored = await db.user.findUnique({ where: { id: user.id } });
    assert.notEqual(stored.resetToken, token);
    assert.equal(stored.resetToken, createHash('sha256').update(token).digest('hex'));
    assert.equal((await reset.POST(req({ token, password: 'NewLocal123!' }))).status, 200);
    assert.equal((await reset.POST(req({ token, password: 'OtherLocal123!' }))).status, 400);
    const unknown = await forgot.POST(req({ email: `${randomUUID()}@movievault.test` }));
    assert.deepEqual(await unknown.json(), await response.json());
  } finally { await db.user.delete({ where: { id: user.id } }); await db.$disconnect(); }
});
test('local DB: independent instances share a fixed window and reset only after expiry', async () => {
  const clients = [new PrismaClient(), new PrismaClient(), new PrismaClient()];
  const key = `integration:${randomUUID()}`;
  const hashedKey = require('node:crypto').createHmac('sha256', process.env.NEXTAUTH_SECRET).update(`5:60000:${key}`).digest('hex');
  try {
    const limiters = clients.map(client => loader({ '@/lib/prisma': client })('src/lib/rateLimit.ts'));
    const results = await Promise.all(Array.from({ length: 30 }, (_, index) => limiters[index % 3].rateLimit(key, 5, 60000)));
    assert.equal(results.filter(result => result.ok).length, 5);
    assert.equal(results.filter(result => !result.ok && result.status === 429).length, 25);
    assert.ok(results.filter(result => !result.ok).every(result => result.retryAfter > 0 && result.retryAfter <= 60));
    const stored = await db.rateLimitBucket.findUnique({ where: { key: hashedKey } });
    assert.equal(stored.count, 6);
    assert.equal(stored.key.includes(key), false);
    await db.rateLimitBucket.update({ where: { key: hashedKey }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const renewed = await limiters[0].rateLimit(key, 5, 60000);
    assert.equal(renewed.ok, true); assert.equal(renewed.remaining, 4);
    const privileges = await db.$queryRaw`SELECT has_table_privilege('anon', '"RateLimitBucket"', 'SELECT,INSERT,UPDATE,DELETE') AS anon, has_table_privilege('authenticated', '"RateLimitBucket"', 'SELECT,INSERT,UPDATE,DELETE') AS authenticated`;
    assert.equal(privileges[0].anon, false); assert.equal(privileges[0].authenticated, false);
  } finally {
    await db.rateLimitBucket.deleteMany({ where: { key: hashedKey } });
    await Promise.all([...clients, db].map(client => client.$disconnect()));
  }
});
test('local DB: reconnect pages through 125 tied-timestamp messages without gaps and rejects a changed thread', async () => {
  const user = await db.user.create({ data: { email: `${randomUUID()}@movievault.test`, hashedPassword: 'synthetic-unused-hash' } });
  const room = await db.watchroom.create({ data: { title: 'Recovery test', creatorId: user.id, members: { create: { userId: user.id, accepted: true } } } });
  try {
    const time = new Date();
    const rows = Array.from({ length: 126 }, (_, index) => ({ id: `${room.id}-${String(index).padStart(4, '0')}`, watchroomId: room.id, userId: user.id, content: `Synthetic ${index}`, createdAt: time }));
    await db.watchroomMessage.createMany({ data: rows });
    const route = loader({ '@/lib/prisma': db, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => ({ user: { id: user.id } }) } })('src/app/api/watchrooms/[watchroomId]/messages/route.ts');
    const recovered = [];
    let cursor = rows[0].id;
    let pages = 0;
    while (true) {
      const params = new URLSearchParams({ after: time.toISOString(), afterId: cursor, thread: 'lobby:lobby' });
      const response = await route.GET(new Request(`http://127.0.0.1/api/test?${params}`), { params: { watchroomId: room.id } });
      assert.equal(response.status, 200);
      const page = await response.json(); pages++;
      recovered.push(...page.messages.map(message => message.id));
      if (!page.hasMore) break;
      cursor = recovered[recovered.length - 1];
    }
    assert.equal(pages, 3);
    assert.deepEqual(recovered, rows.slice(1).map(row => row.id));
    await db.watchroom.update({ where: { id: room.id }, data: { currentMediaType: 'tv', currentTmdbId: '123' } });
    const stale = await route.GET(new Request(`http://127.0.0.1/api/test?thread=lobby:lobby&after=${time.toISOString()}&afterId=${cursor}`), { params: { watchroomId: room.id } });
    assert.equal(stale.status, 409);
    const staleSend = await route.POST(new Request('http://127.0.0.1/api/test', { method: 'POST', body: JSON.stringify({ content: 'Wrong thread', thread: 'lobby:lobby' }) }), { params: { watchroomId: room.id } });
    assert.equal(staleSend.status, 409);
    assert.equal(await db.watchroomMessage.count({ where: { watchroomId: room.id, content: 'Wrong thread' } }), 0);
    const currentSend = await route.POST(new Request('http://127.0.0.1/api/test', { method: 'POST', body: JSON.stringify({ content: 'Current thread', thread: 'tv:123' }) }), { params: { watchroomId: room.id } });
    assert.equal(currentSend.status, 200);
    assert.equal((await currentSend.json()).tmdbId, '123');
  } finally {
    await db.watchroom.delete({ where: { id: room.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test('local DB: activity uses accepted session identity, expires, and cannot recreate removed membership', async () => {
  const owner = await db.user.create({ data: { email: `${randomUUID()}@movievault.test`, hashedPassword: 'synthetic-unused-hash' } });
  const guest = await db.user.create({ data: { email: `${randomUUID()}@movievault.test`, hashedPassword: 'synthetic-unused-hash' } });
  const room = await db.watchroom.create({ data: { title: 'Synthetic activity test', creatorId: owner.id, members: { create: [{ userId: owner.id, accepted: true }, { userId: guest.id, accepted: false }] } } });
  let session = { user: { id: guest.id } };
  const events = [];
  const load = loader({ '@/lib/prisma': db, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => session }, '@/lib/watchroomBroadcast': { broadcastToWatchroom: async (...args) => events.push(args) } });
  const route = load('src/app/api/watchrooms/[watchroomId]/activity/route.ts');
  const context = { params: Promise.resolve({ watchroomId: room.id }) };
  const request = (body) => new Request('http://127.0.0.1/api/test', { method: 'POST', body: JSON.stringify(body) });
  const where = { watchroomId_userId: { watchroomId: room.id, userId: guest.id } };
  try {
    assert.equal((await route.POST(request({ typing: true }), context)).status, 403);
    await db.watchroomMember.update({ where, data: { accepted: true } });
    assert.equal((await route.POST(request({ typing: true, userId: owner.id }), context)).status, 400);
    assert.equal((await route.POST(request({ typing: 'yes' }), context)).status, 400);
    const start = Date.now();
    assert.equal((await route.POST(request({ typing: true }), context)).status, 204);
    const activity = await db.watchroomMember.findUnique({ where });
    assert.ok(activity.lastSeenAt.getTime() >= start);
    assert.equal(activity.typingUntil.getTime() - activity.lastSeenAt.getTime(), 4000);
    assert.equal(events.length, 1);
    assert.deepEqual(events[0], [room.id, 'member:activity', {}]);
    const ownerMember = await db.watchroomMember.findUnique({ where: { watchroomId_userId: { watchroomId: room.id, userId: owner.id } } });
    assert.equal(ownerMember.lastSeenAt, null);
    assert.equal((await route.POST(request({}), context)).status, 204);
    assert.equal(events.length, 1, 'ordinary heartbeats do not fan out');
    assert.equal((await route.POST(request({ typing: false }), context)).status, 204);
    assert.equal((await db.watchroomMember.findUnique({ where })).typingUntil, null);
    await db.watchroomMember.delete({ where });
    assert.equal((await route.POST(request({ typing: true }), context)).status, 403);
    assert.equal(await db.watchroomMember.findUnique({ where }), null);
    session = null;
    assert.equal((await route.POST(request({}), context)).status, 401);
  } finally {
    await db.watchroom.delete({ where: { id: room.id } });
    await db.user.deleteMany({ where: { id: { in: [owner.id, guest.id] } } });
    await db.$disconnect();
  }
});
