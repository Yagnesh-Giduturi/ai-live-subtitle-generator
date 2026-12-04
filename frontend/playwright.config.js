import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:5185', headless: true, launchOptions: { channel: 'msedge' } },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5185',
    url: 'http://127.0.0.1:5185',
    reuseExistingServer: false,
    timeout: 30000,
  },
})
