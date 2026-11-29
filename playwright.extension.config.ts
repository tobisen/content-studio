import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/extension',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  use: { actionTimeout: 10000 },
  reporter: 'list',
})
