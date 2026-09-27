const { readFileSync } = require('node:fs');
const { parseEnv } = require('node:util');

const LOCAL_VARIABLES = [
  'DATABASE_URL', 'DIRECT_URL', 'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_JWT_SECRET', 'MOVIEVAULT_REALTIME',
  'NEXTAUTH_SECRET', 'NEXTAUTH_URL', 'NEXT_PUBLIC_APP_URL',
  'TMDB_API_KEY', 'OMDB_API_KEY', 'YOUTUBE_API_KEY', 'GROQ_API_KEY',
  'RESEND_API_KEY', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET', 'EMAIL_FROM', 'MOVIEVAULT_LOCAL',
];

function assertLocalEnvironment(env) {
  for (const [key, port, protocol] of [
    ['DATABASE_URL', '55322', 'postgresql:'],
    ['DIRECT_URL', '55322', 'postgresql:'],
    ['NEXT_PUBLIC_SUPABASE_URL', '55321', 'http:'],
    ['NEXTAUTH_URL', env.MOVIEVAULT_E2E === '1' ? '3001' : '3000', 'http:'],
    ['NEXT_PUBLIC_APP_URL', env.MOVIEVAULT_E2E === '1' ? '3001' : '3000', 'http:'],
  ]) {
    let url;
    try { url = new URL(env[key]); } catch { throw new Error(`${key} is missing or invalid. Use npm run local:setup.`); }
    if (url.hostname !== '127.0.0.1' || url.port !== port || url.protocol !== protocol || url.search || url.hash) {
      throw new Error(`${key} must target the MovieVault local service on 127.0.0.1:${port}. Remote connections are blocked.`);
    }
    if (protocol === 'postgresql:' && url.pathname !== '/postgres') {
      throw new Error(`${key} must use the local postgres database.`);
    }
  }
  if (env.MOVIEVAULT_LOCAL !== '1') throw new Error('Local mode is required. Use the guarded npm scripts.');
}

function localEnvironment(file = '.env.movievault.local', inherited = process.env) {
  let values;
  try { values = parseEnv(readFileSync(file, 'utf8')); }
  catch { throw new Error('Missing local environment. Start Docker and run npm run local:setup. Production .env is never used as a fallback.'); }
  const env = { ...inherited };
  for (const key of LOCAL_VARIABLES) env[key] = values[key] ?? '';
  // Never inherit a deployment bypass from the parent shell.
  delete env.MOVIEVAULT_E2E;
  delete env.VERCEL_ENV;
  delete env.VERCEL;
  assertLocalEnvironment(env);
  return env;
}

module.exports = { assertLocalEnvironment, localEnvironment };
