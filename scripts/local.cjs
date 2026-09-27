const { spawn } = require('node:child_process');
const { localEnvironment, assertLocalEnvironment } = require('./local-env.cjs');

const commands = {
  restore: ['scripts/verify-restore-local.cjs'],
  e2e: ['scripts/e2e-local.cjs'],
  dev: ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1'],
  build: ['node_modules/next/dist/bin/next', 'build'],
  start: ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1'],
  migrate: ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
  seed: ['scripts/seed-local.cjs'],
  test: ['--test', 'tests/integration/local.test.cjs', 'tests/integration/realtime.test.cjs'],
};

try {
  const args = commands[process.argv[2]];
  if (!args || process.argv.length !== 3) throw new Error('Expected dev, build, start, migrate or seed. Arbitrary commands and extra arguments are not accepted.');
  const env = localEnvironment();
  if (process.argv[2] === 'e2e') {
    env.MOVIEVAULT_E2E = '1';
    env.NEXTAUTH_URL = env.NEXT_PUBLIC_APP_URL = 'http://127.0.0.1:3001';
    assertLocalEnvironment(env);
  }
  const child = spawn(process.execPath, args, { env, stdio: 'inherit' });
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  child.on('exit', code => { process.exitCode = code ?? 1; });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
