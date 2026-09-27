const { spawnSync } = require('node:child_process');
const { assertLocalEnvironment } = require('./local-env.cjs');
assertLocalEnvironment(process.env);
if (process.env.MOVIEVAULT_E2E !== '1') throw new Error('Use npm run test:e2e');
for (const args of [['node_modules/next/dist/bin/next', 'build'], ['node_modules/@playwright/test/cli.js', 'test']]) {
  const result = spawnSync(process.execPath, args, { env: process.env, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
