const { execFileSync } = require('node:child_process');
const { writeFileSync, existsSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
const { assertLocalEnvironment } = require('./local-env.cjs');

try {
  if (existsSync('.env.movievault.local')) throw new Error('Local configuration already exists; refusing to overwrite it.');
  const status = JSON.parse(execFileSync('supabase', ['status', '--output', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  const env = {
    MOVIEVAULT_LOCAL: '1',
    DATABASE_URL: status.DB_URL,
    DIRECT_URL: status.DB_URL,
    NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
    NEXTAUTH_SECRET: randomBytes(32).toString('hex'),
    NEXTAUTH_URL: 'http://127.0.0.1:3000',
    NEXT_PUBLIC_APP_URL: 'http://127.0.0.1:3000',
  };
  assertLocalEnvironment(env);
  if (!env.NEXT_PUBLIC_SUPABASE_ANON_KEY) throw new Error('Local Supabase anon key is missing.');
  writeFileSync('.env.movievault.local', Object.entries(env).map(([key,value]) => `${key}=${JSON.stringify(value)}`).join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  console.log('Created isolated .env.movievault.local. No production settings were read or copied.');
} catch (error) {
  console.error(error instanceof Error && error.message.startsWith('Command failed') ? 'Local Supabase is unavailable. Run supabase start first.' : error.message);
  process.exitCode = 1;
}
