const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertLocalEnvironment, localEnvironment } = require('../scripts/local-env.cjs');
const local = {
  MOVIEVAULT_LOCAL: '1', DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:55322/postgres',
  DIRECT_URL: 'postgresql://postgres:postgres@127.0.0.1:55322/postgres',
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:55321',
  NEXTAUTH_URL: 'http://127.0.0.1:3000', NEXT_PUBLIC_APP_URL: 'http://127.0.0.1:3000',
};
test('accepts only the dedicated local endpoints', () => {
  assert.doesNotThrow(() => assertLocalEnvironment(local));
  for (const key of ['DATABASE_URL','DIRECT_URL','NEXT_PUBLIC_SUPABASE_URL','NEXTAUTH_URL','NEXT_PUBLIC_APP_URL']) {
    for (const value of [undefined, '', local[key].replace('127.0.0.1', 'production.example'), local[key] + '?host=production.example']) {
      assert.throws(() => assertLocalEnvironment({...local, [key]: value}));
    }
  }
  assert.throws(() => assertLocalEnvironment({...local, MOVIEVAULT_LOCAL: undefined}));
});
test('a missing local file never falls back to a production environment', () => {
  assert.throws(() => localEnvironment('/missing/movievault-test.env', {...local, DATABASE_URL:'postgresql://production.example/db'}), /never used as a fallback/);
});
test('local settings override inherited production URLs and blank absent external keys', () => {
  const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
  const { tmpdir } = require('node:os');
  const { join } = require('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'movievault-env-test-'));
  const filename = join(directory, 'local.env');
  try {
    writeFileSync(filename, Object.entries(local).map(([key, value]) => `${key}=${value}`).join('\n'));
    const result = localEnvironment(filename, { DATABASE_URL: 'postgresql://production.example/db', RESEND_API_KEY: 'synthetic-production-placeholder', VERCEL_ENV: 'production' });
    assert.equal(result.DATABASE_URL, local.DATABASE_URL);
    assert.equal(result.RESEND_API_KEY, '');
    assert.equal(result.GROQ_API_KEY, '');
    assert.equal(result.VERCEL_ENV, undefined);
  } finally { rmSync(directory, { recursive: true }); }
});

test('E2E permits only the separate loopback app port and keeps the database locked locally', () => {
  const env = { ...local, MOVIEVAULT_E2E: '1', NEXTAUTH_URL: 'http://127.0.0.1:3001', NEXT_PUBLIC_APP_URL: 'http://127.0.0.1:3001' };
  assertLocalEnvironment(env);
  assert.throws(() => assertLocalEnvironment({ ...env, DATABASE_URL: 'postgresql://production.example/postgres' }));
  assert.throws(() => assertLocalEnvironment({ ...env, NEXTAUTH_URL: 'https://production.example:3001' }));
  assert.throws(() => assertLocalEnvironment({ ...env, MOVIEVAULT_E2E: undefined }));
});
