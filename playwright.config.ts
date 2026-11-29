import { defineConfig, devices } from '@playwright/test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { localToken } from './tests/fixtures/elevenlabs'
const mediaTestRoot = join(tmpdir(), 'content-studio-e2e-' + randomUUID())
export default defineConfig({
  testDir: './tests/e2e',
  globalTeardown: './tests/e2e-teardown.ts',
  metadata: { mediaTestRoot },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5273',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1100 } },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'pnpm --filter @content-studio/api start',
      env: {
        NODE_ENV: 'test',
        API_PORT: '5301',
        LOCAL_ALLOWED_ORIGINS: 'http://127.0.0.1:5273',
        GOOGLE_API_KEY: '',
        GOOGLE_VIDEO_ENABLE_GENERATION: 'false',
        OPENAI_API_KEY: '',
        OPENAI_ENABLE_GENERATION: 'false',
        ELEVENLABS_API_KEY: '',
        LOCAL_ACCESS_TOKEN: localToken,
        CONTENT_DATA_DIR: join(mediaTestRoot, 'content'),
        VOICE_DATA_DIR: join(mediaTestRoot, 'voice'),
        MEDIA_DATA_DIR: join(mediaTestRoot, 'media'),
        FLOW_PRICING_JSON: '',
        MEDIA_FFPROBE_PATH: 'ffprobe',
        ELEVENLABS_ENABLE_GENERATION: 'false',
      },
      url: 'http://127.0.0.1:5301/api/health',
      reuseExistingServer: false,
      timeout: 30000,
    },
    {
      command: 'pnpm --filter @content-studio/web preview --port 5273',
      env: { CONTENT_STUDIO_API_PORT: '5301' },
      url: 'http://127.0.0.1:5273',
      reuseExistingServer: false,
      timeout: 30000,
    },
  ],
})
