import { expect, test } from '@playwright/test'
import { moduleDefinitions } from '../../packages/core/src/index'
test('dashboard connects to the real local API and labels fictional data', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Let’s tell a great story.')
  await expect(page.getByRole('note')).toContainText('demonstration data')
  await expect(page.getByRole('note')).toContainText('fictional')
  await expect(page.getByRole('status')).toContainText('Local API connected')
  await page.getByLabel('Sample period').selectOption('7')
  await expect(page.getByRole('img', { name: /Fictional 7-day/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  expect(errors).toEqual([])
})
test('every product module is reachable through responsive navigation', async ({
  page,
  isMobile,
}) => {
  await page.goto('/')
  for (const module of moduleDefinitions) {
    if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click()
    await page
      .getByRole('link', {
        name: module.id === 'studio' ? 'Studio CREATE' : module.name,
        exact: true,
      })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      module.id === 'overview'
        ? 'Let’s tell a great story.'
        : module.id === 'studio'
          ? 'Voice Studio'
          : module.name,
    )
    await expect(page).toHaveURL(module.id === 'overview' ? /\/$/ : new RegExp(`/${module.id}$`))
    if (isMobile)
      await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveAttribute(
        'aria-expanded',
        'false',
      )
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  }
})
test('channel selection and theme persist after reload', async ({ page, isMobile }) => {
  await page.goto('/')
  if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByLabel('Select channel').selectOption('demo-workspace')
  if (isMobile)
    await page.getByRole('button', { name: 'Close navigation', exact: true }).last().click()
  await expect(page.locator('.page-description')).toContainText('Demo workspace')
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { name: 'Demo workspace', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})
test('integration status comes from backend and recovers from an outage', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/settings')
  await expect(page.getByText('Provider status unavailable')).toBeVisible()
  await expect(page.getByText('Local API unavailable. Start the API')).toBeVisible()
  await page.unroute('**/api/**')
  await page.getByRole('button', { name: 'Check connection' }).click()
  await expect(page.getByRole('heading', { name: 'ElevenLabs', exact: true })).toBeVisible()
  await expect(page.getByText('Not connected', { exact: true })).toHaveCount(6)
  await expect(page.getByText('Mock adapter · no live usage', { exact: true })).toHaveCount(6)
})
test('deep links and missing pages have a useful destination', async ({ page }) => {
  await page.goto('/studio')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Voice Studio')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Voice Studio', exact: true })).toBeVisible()
  await page.goto('/missing-page')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
  await page.getByRole('link', { name: 'Back to overview' }).click()
  await expect(page).toHaveURL(/\/$/)
})
test('PWA manifest, icons, service worker and offline shell work without caching API responses', async ({
  page,
  context,
  request,
  isMobile,
}) => {
  await page.goto('/')
  await expect(page.getByRole('status')).toContainText('Local API connected')
  const manifestResponse = await request.get('/manifest.webmanifest')
  expect(manifestResponse.ok()).toBe(true)
  const manifest = (await manifestResponse.json()) as {
    name: string
    display: string
    start_url: string
    icons: { src: string; sizes: string; purpose?: string }[]
  }
  expect(manifest.name).toBe('Content Studio')
  expect(manifest.display).toBe('standalone')
  expect(manifest.start_url).toBe('/')
  for (const size of ['192x192', '512x512'])
    expect(manifest.icons.some((icon) => icon.sizes === size)).toBe(true)
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src)
    expect(response.headers()['content-type']).toContain('image/png')
    expect((await response.body()).readUInt32BE(16)).toBe(Number(icon.sizes.split('x')[0]))
  }
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  // Chromium's own installability audit; mobile emulation does not support this CDP method.
  if (!isMobile) {
    const cdp = await context.newCDPSession(page)
    const result = await cdp.send('Page.getInstallabilityErrors')
    expect(result.installabilityErrors).toEqual([])
  }
  const cachedUrls = await page.evaluate(async () =>
    (
      await Promise.all(
        (await caches.keys()).map(async (name) =>
          (await (await caches.open(name)).keys()).map((request) => request.url),
        ),
      )
    ).flat(),
  )
  expect(cachedUrls.some((url) => new URL(url).pathname.startsWith('/api/'))).toBe(false)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Let’s tell a great story.')
  await expect(page.getByRole('status')).toContainText('Local API unavailable')
  const response = await page.evaluate(async () => {
    try {
      return (await fetch('/api/health')).ok
    } catch {
      return false
    }
  })
  expect(response).toBe(false)
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Local API connected')
})
test('mobile drawer supports keyboard dismissal and focus return', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile-specific navigation interaction')
  await page.goto('/')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused()
})
