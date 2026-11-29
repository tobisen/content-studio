import { test, expect, chromium } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createApp } from '../../apps/api/src/app'
import { parseEnv } from '../../apps/api/src/env'
import { contentBrief, samplePackage } from '../fixtures/content'
import type { Production } from '../../packages/core/src/index'

test('built unpacked extension pairs, imports with exact snapshots, rejects duplicates, and clears credentials', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cs-extension-browser-'))
  const extension = resolve('apps/extension/dist')
  const context = await chromium.launchPersistentContext(join(root, 'profile'), {
    timeout: 15000,
    ignoreDefaultArgs: ['--disable-extensions'],
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  })
  let app: ReturnType<typeof createApp> | undefined
  try {
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent('serviceworker', { timeout: 15000 }))
    const extensionId = new URL(worker.url()).host
    expect(await worker.evaluate('typeof chrome.sidePanel.setPanelBehavior')).toBe('function')
    expect(await worker.evaluate('chrome.sidePanel.getOptions({})')).toMatchObject({
      path: 'sidepanel.html',
    })
    const token = 'isolated-extension-browser-local-token-32-chars'
    app = createApp(
      parseEnv({
        NODE_ENV: 'test',
        API_PORT: '5302',
        LOCAL_ACCESS_TOKEN: token,
        COMPANION_EXTENSION_ID: extensionId,
        CONTENT_DATA_DIR: join(root, 'content'),
        VOICE_DATA_DIR: join(root, 'voice'),
        MEDIA_DATA_DIR: join(root, 'media'),
        ELEVENLABS_API_KEY: '',
        OPENAI_API_KEY: '',
        GOOGLE_API_KEY: '',
        OPENAI_ENABLE_GENERATION: 'false',
        ELEVENLABS_ENABLE_GENERATION: 'false',
        GOOGLE_VIDEO_ENABLE_GENERATION: 'false',
      }),
    )
    await app.listen({ host: '127.0.0.1', port: 5302 })
    const headers = {
      host: '127.0.0.1:5302',
      origin: 'http://127.0.0.1:4173',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    }
    const created = (
      await app.inject({
        method: 'POST',
        url: '/api/content/productions',
        headers,
        payload: JSON.stringify({ channelId: 'extraordinary-earth', brief: contentBrief }),
      })
    ).json<Production>()
    const production = (
      await app.inject({
        method: 'POST',
        url: `/api/content/productions/${created.id}/save`,
        headers,
        payload: JSON.stringify({ baseVersion: 1, content: samplePackage, status: 'draft' }),
      })
    ).json<Production>()
    const observedOrigins: string[] = []
    // Fixed production URL maps to the isolated real API. Owner's port 3001 is never contacted.
    await context.route('**/*', async (route) => {
      const url = route.request().url()
      if (url.startsWith('http://127.0.0.1:3001/api/companion/')) {
        observedOrigins.push(route.request().headers().origin ?? '')
        return route.continue({ url: url.replace(':3001/', ':5302/') })
      }
      if (url.startsWith(`chrome-extension://${extensionId}/`)) return route.continue()
      return route.abort()
    })
    const page = await context.newPage(),
      errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`)
    await page.getByLabel('Local access token', { exact: true }).fill(token)
    await page.getByRole('button', { name: 'Pair local workspace', exact: true }).click()
    await expect(page.getByText('Connected · local workspace', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Saved production', { exact: true })).toBeVisible()
    await page.getByLabel('Saved production', { exact: true }).selectOption(production.id)
    await expect(page.getByLabel('Video prompt', { exact: true })).toHaveValue(
      /Underwater documentary scene/,
    )
    const prompt = 'Exact owner image prompt snapshot for this scene'
    await page.getByLabel('Image prompt', { exact: true }).fill(prompt)
    await page.getByRole('button', { name: 'Save scene prompts', exact: true }).click()
    await expect(page.getByText('Scene prompts saved.', { exact: false })).toBeVisible()
    await page.getByRole('button', { name: 'Copy video prompt', exact: true }).click()
    await expect(page.getByText('Prompt copied.', { exact: false })).toBeVisible()
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2JeYAAAAASUVORK5CYII=',
      'base64',
    )
    await page
      .getByLabel('Import footage', { exact: true })
      .setInputFiles({ name: 'local-fixture.png', mimeType: 'image/png', buffer: png })
    await expect(page.getByText('Awaiting review in Media Studio.', { exact: false })).toBeVisible()
    await expect(page.locator('.takes')).toContainText('in-review')
    const stored = (await app.inject({ url: '/api/media/workspace', headers })).json()
    expect(stored.assets[0]).toMatchObject({
      productionId: production.id,
      productionVersion: 2,
      sceneId: 'scene-1',
      promptReference: prompt,
      reviewStatus: 'in-review',
    })
    const mediaLink = page.getByRole('link', {
      name: 'Open this scene in Media Studio',
      exact: true,
    })
    await expect(mediaLink).toHaveAttribute('href', /version=2&scene=scene-1/)
    expect(await mediaLink.getAttribute('href')).not.toContain(token)
    await page
      .getByLabel('Import footage', { exact: true })
      .setInputFiles({ name: 'same-file.png', mimeType: 'image/png', buffer: png })
    await expect(page.getByRole('alert')).toContainText('already imported')
    await page.reload()
    await expect(page.getByText('Disconnected', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Local access token', { exact: true })).toHaveValue('')
    await expect(page.getByLabel('Video prompt', { exact: true })).toHaveCount(0)
    await page.getByLabel('Local access token', { exact: true }).fill(token)
    await page.getByRole('button', { name: 'Pair local workspace', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Disconnect', exact: true })).toBeEnabled()
    await page.getByRole('button', { name: 'Disconnect', exact: true }).click()
    await expect(page.getByText('Disconnected', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Local access token', { exact: true })).toHaveValue('')
    await expect(page.getByLabel('Video prompt', { exact: true })).toHaveCount(0)
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
    expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([])
    expect(observedOrigins.length).toBeGreaterThan(3)
    expect(observedOrigins.every((origin) => origin === `chrome-extension://${extensionId}`)).toBe(
      true,
    )
    expect(errors).toEqual([])
  } finally {
    await context.close()
    await app?.close()
    await rm(root, { recursive: true, force: true })
  }
})
