const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const { parseEnv } = require('node:util');
const { assertLocalEnvironment } = require('./local-env.cjs');
try {
  const filename = '.env.movievault.local';
  const current = parseEnv(readFileSync(filename, 'utf8'));
  assertLocalEnvironment(current);
  const status = JSON.parse(execFileSync('supabase', ['status', '--output', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  assertLocalEnvironment({ ...current, DATABASE_URL: status.DB_URL, DIRECT_URL: status.DB_URL, NEXT_PUBLIC_SUPABASE_URL: status.API_URL });
  if (!status.JWT_SECRET || !status.SERVICE_ROLE_KEY) throw new Error('Local signing credentials are unavailable');
  // The local schema owner must delegate USAGE; the app's postgres role cannot.
  const localDb = new URL(status.DB_URL);
  execFileSync('psql', ['-h', '127.0.0.1', '-p', '55322', '-U', 'supabase_admin', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', 'GRANT USAGE ON SCHEMA realtime, auth TO movievault_realtime;'], {
    env: { ...process.env, PGPASSWORD: decodeURIComponent(localDb.password) }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const values = { ...current, SUPABASE_JWT_SECRET: status.JWT_SECRET, SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY, MOVIEVAULT_REALTIME: '1' };
  writeFileSync(filename, Object.entries(values).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join('\n') + '\n', { mode: 0o600 });
  console.log('Private Realtime configured using local-only credentials. Restart the local app.');
} catch { console.error('Could not configure local Realtime. Start local Supabase and run local:setup first.'); process.exitCode = 1; }
