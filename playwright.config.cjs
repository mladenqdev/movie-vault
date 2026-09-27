const { defineConfig } = require('@playwright/test');
const { assertLocalEnvironment } = require('./scripts/local-env.cjs');
assertLocalEnvironment(process.env);
module.exports = defineConfig({
  testDir: './tests/e2e', timeout: 60000, workers: 1, retries: 0,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3001', channel: 'chrome', trace: 'off', screenshot: 'only-on-failure', serviceWorkers: 'block' },
  webServer: { command: 'node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3001', url: 'http://127.0.0.1:3001/login', reuseExistingServer: false, timeout: 30000 },
});
