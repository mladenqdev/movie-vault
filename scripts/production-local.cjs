const { readFileSync } = require('node:fs');
const { parseEnv } = require('node:util');
const { spawn } = require('node:child_process');

try {
  if (process.argv.length !== 2) throw new Error('Extra arguments are not accepted.');
  const port = process.env.PORT ?? '3002';
  if (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
    throw new Error('PORT must be an integer between 1024 and 65535.');
  }
  const values = parseEnv(readFileSync('.env', 'utf8'));
  const api = new URL(values.NEXT_PUBLIC_SUPABASE_URL);
  if (api.protocol !== 'https:' || !/^[a-z0-9]+\.supabase\.co$/.test(api.hostname) || api.search || api.hash) {
    throw new Error('Expected the existing hosted Supabase project.');
  }
  const project = api.hostname.split('.')[0];
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    const url = new URL(values[key]);
    const sameProject = url.hostname === `db.${project}.supabase.co` ||
      (url.hostname.endsWith('.pooler.supabase.com') && decodeURIComponent(url.username).endsWith(`.${project}`));
    if (!sameProject || !['postgres:', 'postgresql:'].includes(url.protocol) || url.pathname !== '/postgres') {
      throw new Error(`${key} does not match the hosted Supabase project.`);
    }
  }
  for (const key of ['NEXTAUTH_SECRET', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']) {
    if (!values[key]) throw new Error(`Missing ${key}.`);
  }
  const env = { ...process.env };
  const names = [
    'DATABASE_URL', 'DIRECT_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'NEXTAUTH_SECRET', 'TMDB_API_KEY', 'OMDB_API_KEY', 'YOUTUBE_API_KEY', 'GROQ_API_KEY',
    'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'RESEND_API_KEY',
    'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_JWT_SECRET', 'MOVIEVAULT_REALTIME', 'EMAIL_FROM',
  ];
  for (const name of names) env[name] = values[name] ?? '';
  delete env.MOVIEVAULT_LOCAL;
  delete env.MOVIEVAULT_E2E;
  delete env.VERCEL;
  env.VERCEL_ENV = 'production';
  env.NODE_ENV = 'development';
  env.NEXTAUTH_URL = env.NEXT_PUBLIC_APP_URL = `http://127.0.0.1:${port}`;
  console.log('MovieVault is using the PRODUCTION database. Changes through the app affect real data.');
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', port], { env, stdio: 'inherit' });
  child.on('error', () => { console.error('Could not start the application.'); process.exitCode = 1; });
  child.on('exit', code => { process.exitCode = code ?? 1; });
} catch (error) {
  console.error(error.code === 'ENOENT' ? 'Missing .env production configuration.' : error.message);
  process.exitCode = 1;
}
