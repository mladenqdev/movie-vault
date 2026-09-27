const { execFileSync } = require('node:child_process');
const { mkdtempSync, chmodSync, rmSync, mkdirSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');
const { assertLocalEnvironment } = require('./local-env.cjs');
assertLocalEnvironment(process.env);
process.umask(0o077);
const connection = new URL(process.env.DIRECT_URL);
const env = { ...process.env, PGPASSWORD: decodeURIComponent(connection.password) };
const suffix = randomUUID().replaceAll('-', '');
const source = `mv_verify_src_${suffix}`, target = `mv_verify_dst_${suffix}`;
const allowed = new Set([source, target]);
const created = [], clients = [];
const directory = mkdtempSync(join(tmpdir(), 'movievault-restore-'));
chmodSync(directory, 0o700);
let phase = 'initialization';
function command(binary, database, args) {
  if (database !== 'postgres' && !allowed.has(database)) throw new Error('Unexpected database target');
  return execFileSync(binary, ['-h', '127.0.0.1', '-p', '55322', '-U', decodeURIComponent(connection.username), '-d', database, ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}
function client(database) {
  assert(allowed.has(database));
  const url = new URL(connection); url.pathname = `/${database}`;
  const db = new PrismaClient({ datasources: { db: { url: url.href } } }); clients.push(db); return db;
}
(async () => {
  try {
    phase = 'local public schema export';
    command('pg_dump', 'postgres', ['--schema=public', '--schema-only', '--no-owner', '--no-acl', '-Fc', '-f', join(directory, 'schema.dump')]);
    for (const database of allowed) {
      phase = 'create fresh verification database';
      command('psql', 'postgres', ['-v', 'ON_ERROR_STOP=1', '-c', `CREATE DATABASE "${database}" TEMPLATE template0`]);
      created.push(database);
    }
    phase = 'restore schema into fresh fixture database';
    command('pg_restore', source, ['--clean', '--if-exists', '--exit-on-error', '--no-owner', '--no-acl', join(directory, 'schema.dump')]);
    const src = client(source);
    const user = await src.user.create({ data: { email: 'restore@movievault.test', username: 'restore-fixture', hashedPassword: 'synthetic-not-a-login-hash' } });
    const list = await src.watchlist.create({ data: { userId: user.id, title: 'Restore fixture', mediaItems: { create: [{ mediaType: 'movie', tmdbId: '123', title: 'Movie', posterPath: '' }, { mediaType: 'tv', tmdbId: '123', title: 'TV', posterPath: '' }] } } });
    await src.mediaRating.create({ data: { userId: user.id, mediaType: 'movie', tmdbId: '123', rating: 8 } });
    const room = await src.watchroom.create({ data: { creatorId: user.id, title: 'Restore room', members: { create: { userId: user.id, accepted: true } }, messages: { create: { userId: user.id, content: 'Restored message' } } } });
    phase = 'fixture backup and restore';
    command('pg_dump', source, ['--schema=public', '--no-owner', '--no-acl', '-Fc', '-f', join(directory, 'fixture.dump')]);
    command('pg_restore', target, ['--clean', '--if-exists', '--exit-on-error', '--no-owner', '--no-acl', join(directory, 'fixture.dump')]);
    const dst = client(target);
    phase = 'verify restored rows, relations and constraints';
    const snapshot = async db => ({
      user: await db.user.findUnique({ where: { id: user.id } }),
      list: await db.watchlist.findUnique({ where: { id: list.id }, include: { mediaItems: { orderBy: { mediaType: 'asc' } } } }),
      room: await db.watchroom.findUnique({ where: { id: room.id }, include: { members: true, messages: true } }),
      ratings: await db.mediaRating.findMany({ where: { userId: user.id } }),
    });
    assert.deepEqual(await snapshot(dst), await snapshot(src));
    await assert.rejects(dst.watchlistMedia.create({ data: { watchlistId: list.id, mediaType: 'movie', tmdbId: '123', title: 'Duplicate', posterPath: '' } }), error => error.code === 'P2002');
    await assert.rejects(dst.watchlist.create({ data: { userId: randomUUID(), title: 'Invalid owner' } }), error => error.code === 'P2003');
    const security = await dst.$queryRaw`SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname IN ('RateLimitBucket', 'Watchroom', 'WatchroomMember', 'WatchroomMessage') ORDER BY relname`;
    assert.equal(security.length, 4); assert(security.every(row => row.relrowsecurity));
    phase = 'retention on restored synthetic database';
    const { loader } = require('../tests/load-ts.cjs');
    const { pruneExpiredBuckets } = loader()('src/lib/rateLimitMaintenance.ts');
    await dst.rateLimitBucket.createMany({ data: [
      { key: 'synthetic-active', count: 1, expiresAt: new Date(Date.now() + 60000) },
      { key: 'synthetic-recent-expired', count: 1, expiresAt: new Date(Date.now() - 86400000) },
      { key: 'synthetic-old-a', count: 1, expiresAt: new Date(Date.now() - 8 * 86400000) },
      { key: 'synthetic-old-b', count: 1, expiresAt: new Date(Date.now() - 9 * 86400000) },
    ] });
    assert.equal(await pruneExpiredBuckets(dst, 1), 1);
    assert.equal(await dst.rateLimitBucket.count(), 3);
    assert.equal(await pruneExpiredBuckets(dst), 1);
    assert.deepEqual((await dst.rateLimitBucket.findMany({ orderBy: { key: 'asc' } })).map(row => row.key), ['synthetic-active', 'synthetic-recent-expired']);
    assert.equal(await pruneExpiredBuckets(dst), 0);
    mkdirSync('local-verification', { recursive: true });
    writeFileSync('local-verification/restore-report.json', JSON.stringify({ verifiedAt: new Date().toISOString(), scope: 'public schema with synthetic fixtures only; not Supabase Auth/Realtime configuration or production data', restored: { users: 1, watchlists: 1, mediaItems: 2, ratings: 1, rooms: 1, members: 1, messages: 1 }, verified: ['exact row/relationship equality', 'unique constraint', 'foreign key', 'RLS flags', 'bounded retention preserves active/recent buckets'] }, null, 2) + '\n');
    console.log('Local public-schema backup/restore and synthetic data checks passed.');
  } catch { console.error(`Local restore verification failed during: ${phase}`); process.exitCode = 1; }
  finally {
    await Promise.all(clients.map(db => db.$disconnect()));
    for (const database of created.reverse()) {
      try {
        assert(allowed.has(database) && /^mv_verify_(src|dst)_[a-f0-9]{32}$/.test(database));
        command('psql', 'postgres', ['-v', 'ON_ERROR_STOP=1', '-c', `DROP DATABASE "${database}"`]);
      } catch { console.error('Could not remove a temporary verification database.'); process.exitCode = 1; }
    }
    rmSync(directory, { recursive: true, force: true });
  }
})();
