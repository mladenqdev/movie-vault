const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { assertLocalEnvironment } = require('../../scripts/local-env.cjs');
assertLocalEnvironment(process.env);
const { PrismaClient } = require('@prisma/client');
const { createClient } = require('@supabase/supabase-js');
const { loader } = require('../load-ts.cjs');
const db = new PrismaClient();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate) {
  for (let attempt = 0; attempt < 80; attempt++) { if (predicate()) return; await sleep(50); }
  throw new Error('Timed out waiting for local Realtime event');
}
function subscribe(client, topic, received) {
  const channel = client.channel(topic, { config: { private: true, broadcast: { ack: true } } });
  channel.on('broadcast', { event: 'invalidate' }, ({ payload }) => received.push(payload));
  return new Promise(resolve => channel.subscribe((status, error) => {
    if (['SUBSCRIBED', 'CHANNEL_ERROR', 'TIMED_OUT'].includes(status)) resolve({ channel, status, error: error?.message });
  }, 5000));
}
test('local Realtime: own-topic-only reads, no client publish, removed member exclusion and password topic rotation', { timeout: 30000 }, async () => {
  const clients = [];
  const users = [];
  let room;
  const makeClient = () => {
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    clients.push(client); return client;
  };
  try {
    for (let i = 0; i < 3; i++) users.push(await db.user.create({ data: { email: `${randomUUID()}@movievault.test`, hashedPassword: `synthetic-${randomUUID()}` } }));
    const [alice, bob, invited] = users;
    room = await db.watchroom.create({ data: { title: 'Private transport test', creatorId: alice.id, members: { create: [{ userId: alice.id, accepted: true }, { userId: bob.id, accepted: true }, { userId: invited.id, accepted: false }] } } });
    const load = loader({ '@/lib/prisma': db });
    const server = load('src/lib/realtimeServer.ts');
    const { broadcastToWatchroom } = load('src/lib/watchroomBroadcast.ts');
    const sessions = await Promise.all(users.map(user => server.issueRealtimeSession(user.id)));
    assert.ok(sessions.every(Boolean), 'Run npm run local:realtime before this test');
    const records = [[], [], []];
    const own = [];
    for (let i = 0; i < 3; i++) {
      const client = makeClient(); await client.realtime.setAuth(sessions[i].token);
      const joined = await subscribe(client, sessions[i].topic, records[i]);
      assert.equal(joined.status, 'SUBSCRIBED', joined.error); own.push(joined.channel);
    }
    const observer = makeClient(); await observer.realtime.setAuth(sessions[0].token);
    const observed = [];
    assert.equal((await subscribe(observer, sessions[0].topic, observed)).status, 'SUBSCRIBED');
    const outsider = makeClient(); await outsider.realtime.setAuth(sessions[1].token);
    assert.equal((await subscribe(outsider, sessions[0].topic, [])).status, 'CHANNEL_ERROR');
    assert.equal((await subscribe(makeClient(), sessions[0].topic, [])).status, 'CHANNEL_ERROR');
    await broadcastToWatchroom(room.id, 'message:new', { message: { content: 'Must never enter a broadcast payload' } });
    await until(() => records[0].length === 1 && records[1].length === 1 && observed.length === 1);
    assert.deepEqual(records[0][0], { resource: 'watchroom', id: room.id });
    assert.equal(records[2].length, 0);
    // Even a valid token has no permission to forge a server event.
    await own[0].send({ type: 'broadcast', event: 'invalidate', payload: { resource: 'forged' } });
    await sleep(200);
    assert.equal(observed.some(event => event.resource === 'forged'), false);
    await db.watchroomMember.delete({ where: { watchroomId_userId: { watchroomId: room.id, userId: bob.id } } });
    await broadcastToWatchroom(room.id, 'message:new', { message: { content: 'After removal' } });
    await until(() => records[0].length === 2);
    await server.publishInvalidation([bob.id], { resource: 'notifications' });
    await until(() => records[1].some(event => event.resource === 'notifications'));
    assert.equal(records[1].filter(event => event.resource === 'watchroom').length, 1);
    await db.user.update({ where: { id: alice.id }, data: { hashedPassword: 'new-synthetic-password' } });
    const rotated = await server.issueRealtimeSession(alice.id);
    assert.notEqual(rotated.topic, sessions[0].topic);
    const newClient = makeClient(); await newClient.realtime.setAuth(rotated.token);
    const freshEvents = [];
    assert.equal((await subscribe(newClient, rotated.topic, freshEvents)).status, 'SUBSCRIBED');
    await server.publishInvalidation([alice.id], { resource: 'notifications' });
    await until(() => freshEvents.length === 1);
    assert.equal(records[0].length, 2);
    // The custom token cannot read application data through PostgREST.
    const rest = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/User?select=id`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${sessions[0].token}` } });
    assert.ok([401, 403].includes(rest.status));
  } finally {
    await Promise.all(clients.map(client => client.removeAllChannels()));
    clients.forEach(client => client.realtime.disconnect());
    if (room) await db.watchroom.delete({ where: { id: room.id } });
    await db.user.deleteMany({ where: { id: { in: users.map(user => user.id) } } });
    await db.$disconnect();
  }
});
