import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { localToken } from '../fixtures/elevenlabs'
import { contentBrief, samplePackage } from '../fixtures/content'
import type { Production } from '../../packages/core/src/index'
test('real private import, review, reopen, Library and manifest export without paid calls', async ({
  page,
  request,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop',
    'One focused critical workflow; physical/mobile visual review is manual.',
  )
  const headers = { Authorization: `Bearer ${localToken}`, Origin: 'http://127.0.0.1:5273' }
  const created = await request.post('/api/content/productions', {
    headers,
    data: { channelId: 'extraordinary-earth', brief: contentBrief },
  })
  expect(created.ok()).toBe(true)
  const production = (await created.json()) as Production
  const saved = await request.post(`/api/content/productions/${production.id}/save`, {
    headers,
    data: { baseVersion: 1, content: samplePackage, status: 'draft' },
  })
  expect(saved.ok()).toBe(true)
  const newerContent = structuredClone(samplePackage)
  newerContent.scenes[0]!.videoPrompt =
    'New version prompt; must not replace the linked older version.'
  const newer = await request.post(`/api/content/productions/${production.id}/save`, {
    headers,
    data: { baseVersion: 2, content: newerContent, status: 'draft' },
  })
  expect(newer.ok()).toBe(true)
  let paidRequests = 0
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const endpoint of [
    '**/api/content/generate',
    '**/api/voice/generations',
    '**/api/google-video/generate',
  ])
    await page.route(endpoint, (route) => {
      paidRequests++
      return route.abort()
    })
  await page.goto(`/studio/media?production=${production.id}&version=2&scene=scene-2`)
  await page.getByLabel('Local access token', { exact: true }).fill(localToken)
  await page.getByRole('button', { name: 'Unlock Media Studio', exact: true }).click()
  await expect(page.getByLabel('Production version')).toHaveValue('2')
  await expect(page.getByLabel('Flow-ready video prompt')).toHaveValue(/Subject: Ocean scene 2/)
  await page.getByRole('button', { name: /1\. Ocean scene 1/ }).click()
  await expect(page.getByLabel('Flow-ready video prompt')).toHaveValue(
    /Underwater documentary scene/,
  )
  const prompt = 'Owner-edited vertical documentary prompt. Natural motion, continuous camera.'
  await page.getByLabel('Flow-ready video prompt').fill(prompt)
  const bytes = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 90
    canvas.height = 160
    const context = canvas.getContext('2d')!
    context.fillStyle = '#206d59'
    context.fillRect(0, 0, 90, 160)
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  await page.getByLabel('Import video or images').setInputFiles({
    name: 'vertical-scene.png',
    mimeType: 'image/png',
    buffer: Buffer.from(bytes, 'base64'),
  })
  await expect(page.getByText('Media imported privately.', { exact: false })).toBeVisible()
  await expect(page.locator('.media-take')).toContainText('90 × 160')
  await page.getByRole('button', { name: 'Preview take', exact: true }).click()
  await expect(page.locator('.private-media img')).toBeVisible()
  await expect
    .poll(() =>
      page.locator('.private-media img').evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(90)
  await page
    .getByLabel('Take quality review notes')
    .fill('Owner reviewed this synthetic test image.')
  await page.getByRole('button', { name: 'Approve take', exact: true }).click()
  await expect(page.getByText('Owner review saved.', { exact: false })).toBeVisible()
  await page.getByLabel('Ready for assembly', { exact: true }).check()
  await page.getByRole('button', { name: 'Save scene workspace', exact: true }).last().click()
  await expect(page.getByText('Scene workspace saved locally.', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByLabel('Local access token', { exact: true }).fill(localToken)
  await page.getByRole('button', { name: 'Unlock Media Studio', exact: true }).click()
  await page.getByRole('button', { name: /1\. Ocean scene 1/ }).click()
  await expect(page.getByLabel('Flow-ready video prompt')).toHaveValue(prompt)
  await expect(page.getByLabel('Ready for assembly', { exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Save & build assembly manifest' }).click()
  await expect(
    page.getByText('Missing saved narration audio for this production version.', { exact: true }),
  ).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export assembly JSON' }).click()
  const artifact = await download,
    manifest = JSON.parse(await readFile((await artifact.path())!, 'utf8'))
  expect(manifest.productionId).toBe(production.id)
  expect(manifest.productionVersion).toBe(2)
  expect(manifest.readyForAssembly).toBe(false)
  expect(manifest.scenes[0].assetId).toBeTruthy()
  await page.getByRole('link', { name: 'Content Library', exact: true }).click()
  await page.getByLabel('Filter media type').selectOption('image')
  await page.getByLabel('Filter footage review').selectOption('approved')
  await expect(page.getByRole('heading', { name: 'vertical-scene.png', exact: true })).toBeVisible()
  expect(paidRequests).toBe(0)
  expect(errors).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
