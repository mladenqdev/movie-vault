const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('./load-ts.cjs');
const load = loader({
  '@/lib/prisma': new Proxy({}, { get: (_, key) => { if (key === '__esModule') return false; throw new Error('Unexpected database access'); } }),
  '@/lib/auth': { authOptions: {} },
  'next-auth': { getServerSession: async () => ({ user: { id: 'synthetic-user' } }) },
  'next-auth/next': { getServerSession: async () => ({ user: { id: 'synthetic-user' } }) },
  'next/cache': { unstable_cache: callback => callback },
  '@/lib/helpers/mediaEnrichment': { getEnrichedMediaData: () => { throw new Error('Unexpected enrichment'); }, getEnrichedMediaList: () => { throw new Error('Unexpected enrichment'); } },
});

test('query integers reject partial numbers and oversized offsets; flags require exact booleans', () => {
  const { queryInteger, queryBoolean } = load('src/lib/validation/api.ts');
  for (const value of ['', '0', '-1', '1.5', '1abc', '1e3', '10001', '99999999999999999']) assert.throws(() => queryInteger(value, 'page', 1, 10000));
  assert.equal(queryInteger(null, 'page', 1, 10000), 1);
  assert.equal(queryInteger('10000', 'page', 1, 10000), 10000);
  assert.equal(queryBoolean('false', 'all'), false);
  assert.equal(queryBoolean('true', 'all'), true);
  assert.throws(() => queryBoolean('yes', 'all'));
});

test('invalid collection queries return 400 before any database access', async () => {
  for (const [route, queries] of [
    ['reviews', ['page=1abc', 'pageSize=51', 'mediaType=person&tmdbId=1', 'tmdbId=1', 'user=unknown']],
    ['discussion', ['page=99999999999', 'pageSize=101', 'page=-1']],
    ['watchlists', ['all=yes', 'all=true&page=2.5', 'pageSize=0']],
  ]) {
    for (const query of queries) {
      const prefix = route === 'discussion' ? 'mediaType=movie&tmdbId=1&' : '';
      assert.equal((await load(`src/app/api/${route}/route.ts`).GET(new Request(`http://127.0.0.1/api/test?${prefix}${query}`))).status, 400, `${route}: ${query}`);
    }
  }
});

test('invalid provider paths and queries never call upstream services', async () => {
  const original = global.fetch;
  let calls = 0;
  global.fetch = async () => { calls++; throw new Error('Unexpected upstream call'); };
  try {
    for (const suffix of ['route.ts', 'recommendations/route.ts', 'external-reviews/route.ts']) {
      for (const params of [{ media: 'person', id: '1' }, { media: 'movie', id: '../account' }, { media: 'tv', id: '1?api_key=x' }]) {
        const response = await load(`src/app/api/media/[media]/[id]/${suffix}`).GET(new Request('http://127.0.0.1/api/test'), { params: Promise.resolve(params) });
        assert.equal(response.status, 400);
      }
    }
    for (const path of ['tmdb/search', 'youtube/search']) {
      for (const query of ['', ' '.repeat(4), 'a'.repeat(201)]) assert.equal((await load(`src/app/api/${path}/route.ts`).GET(new Request(`http://127.0.0.1/api/test?query=${encodeURIComponent(query)}`))).status, 400);
    }
    for (const path of ['tmdb/trending', 'tmdb/top-rated']) assert.equal((await load(`src/app/api/${path}/route.ts`).GET(new Request('http://127.0.0.1/api/test?mediaType=person'))).status, 400);
    assert.equal(calls, 0);
  } finally { global.fetch = original; }
});

test('bcrypt upgrade verifies hashes produced by v5 without changing stored hashes', async () => {
  const bcrypt = require('bcrypt');
  const hash = '$2b$10$D/dZmzLjsjOYumzJv4J8Ie1lENt2EX2UhzfQXONN39ns.iJ7JjYdq';
  assert.equal(await bcrypt.compare('SyntheticCompat123!', hash), true);
  assert.equal(await bcrypt.compare('WrongPassword123!', hash), false);
});
