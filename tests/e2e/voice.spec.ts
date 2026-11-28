import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { silence, localToken } from '../fixtures/elevenlabs'
import type { GenerationRecord } from '../../packages/core/src/index'
const voice = { id: 'voice_test', name: 'Sample narrator', category: 'premade', customRate: false }
const model = {
  id: 'eleven_multilingual_v2',
  name: 'Multilingual v2',
  maxCharacters: 10000,
  settings: ['stability', 'similarityBoost', 'style', 'speed', 'speakerBoost'],
  discreteStability: false,
  creditMultiplier: 1,
}
async function mockVoiceApi(
  page: Page,
  options: {
    generationError?: { code: string; message: string }
    limited?: boolean
    enabled?: boolean
  } = {},
) {
  let paidRequests = 0
  let verificationRequests = 0
  let records: GenerationRecord[] = []
  await page.route('**/api/elevenlabs/**', async (route) => {
    const url = new URL(route.request().url())
    const response = (body: unknown) => route.fulfill({ json: body })
    if (url.pathname.endsWith('/config'))
      return response({
        configured: true,
        generationEnabled: options.enabled ?? true,
        localAccessConfigured: true,
        maxCharacters: 500,
        generationTimeoutMs: 60000,
      })
    expect(route.request().headers().authorization).toBe(`Bearer ${localToken}`)
    if (url.pathname.endsWith('/verify')) {
      verificationRequests++
      return response({
        state: options.limited ? 'limited' : 'connected',
        checkedAt: new Date().toISOString(),
        voices: { voices: [voice], nextPageToken: 'page-2' },
        models: [
          model,
          {
            id: 'eleven_v3',
            name: 'Eleven v3',
            maxCharacters: 5000,
            settings: ['stability'],
            discreteStability: true,
            creditMultiplier: null,
          },
        ],
        subscription: options.limited
          ? null
          : {
              tier: 'starter',
              used: 40,
              limit: 1000,
              remaining: 960,
              fetchedAt: new Date().toISOString(),
              source: 'provider',
              unit: 'credits',
            },
        capabilities: {
          voices: true,
          models: true,
          subscription: !options.limited,
          synthesis: 'unverified',
        },
        errors: options.limited
          ? [
              {
                resource: 'subscription',
                code: 'FORBIDDEN',
                message: 'The API key does not have permission for subscription data.',
              },
            ]
          : [],
      })
    }
    if (url.pathname.endsWith('/voices'))
      return response({
        voices: [
          {
            ...voice,
            id: 'custom_voice',
            name: 'Custom-priced voice',
            category: 'professional',
            customRate: true,
          },
        ],
        nextPageToken: null,
      })
    if (url.pathname.endsWith('/subscription'))
      return response({
        tier: 'starter',
        used: 67,
        limit: 1000,
        remaining: 933,
        fetchedAt: new Date().toISOString(),
        source: 'provider',
        unit: 'credits',
      })
    throw new Error('Unexpected voice read endpoint')
  })
  await page.route('**/api/voice/**', async (route) => {
    expect(route.request().headers().authorization).toBe(`Bearer ${localToken}`)
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/history')) return route.fulfill({ json: { records } })
    if (url.pathname.endsWith('/generations')) {
      paidRequests++
      const input = route.request().postDataJSON()
      expect(input.confirmed).toBe(true)
      expect(input.requestId).toMatch(/^[a-f0-9-]{36}$/)
      await new Promise((resolve) => setTimeout(resolve, 150))
      if (options.generationError)
        return route.fulfill({
          status: 429,
          json: { error: { ...options.generationError, retryable: false } },
        })
      const record: GenerationRecord = {
        id: input.requestId,
        channelId: input.channelId,
        voiceId: input.voiceId,
        voiceName: 'Sample narrator',
        modelId: input.modelId,
        characterCount: Array.from(input.text).length,
        createdAt: new Date().toISOString(),
        state: 'succeeded',
        errorCode: null,
        estimatedCredits: Array.from(input.text).length,
        providerReportedCharacterCost: 27,
        durationSeconds: (20 * 1152) / 44100,
        bytes: silence.length,
        saved: false,
      }
      records = [record]
      return route.fulfill({ json: record })
    }
    if (url.pathname.endsWith('/audio'))
      return route.fulfill({ contentType: 'audio/mpeg', body: silence })
    if (url.pathname.endsWith('/save')) {
      records = records.map((record) => ({ ...record, saved: true }))
      return route.fulfill({ json: records[0] })
    }
    throw new Error('Unexpected voice asset endpoint')
  })
  return { paidRequests: () => paidRequests, verificationRequests: () => verificationRequests }
}
async function unlock(page: Page) {
  await page.getByLabel('Local access token').fill(localToken)
  await page.getByRole('button', { name: 'Unlock & load voices' }).click()
  await expect(page.getByLabel('Voice', { exact: true })).toHaveValue('voice_test')
}
test('Voice Studio is usable without a key and never generates on load', async ({ page }) => {
  let paidRequests = 0
  await page.route('**/api/voice/generations', async (route) => {
    paidRequests++
    await route.abort()
  })
  await page.goto('/studio')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Voice Studio')
  await expect(page.getByText('No API key configured.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Unlock & load voices' })).toBeDisabled()
  await page.getByLabel('Script', { exact: false }).fill('Hello Earth.')
  await expect(page.locator('#character-count')).toContainText('12 / 500 characters')
  await expect(page.getByRole('button', { name: 'Review generation' })).toBeDisabled()
  expect(paidRequests).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
test('explicit confirmation produces playable audio, a download, local save and history', async ({
  page,
}) => {
  const calls = await mockVoiceApi(page)
  await page.goto('/studio')
  await expect(page.getByRole('heading', { name: 'Voice Studio', exact: true })).toBeVisible()
  expect(calls.verificationRequests()).toBe(0)
  expect(calls.paidRequests()).toBe(0)
  await unlock(page)
  await expect(page.getByText('960', { exact: true })).toBeVisible()
  await page.getByLabel('Script', { exact: false }).fill('Across the Earth, a new story begins.')
  await page.getByRole('button', { name: 'Review generation' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(calls.paidRequests()).toBe(0)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  expect(calls.paidRequests()).toBe(0)
  await page.getByRole('button', { name: 'Review generation' }).click()
  await page.getByRole('button', { name: 'Confirm & generate' }).click()
  await expect(page.getByRole('button', { name: 'Generating audio…' })).toBeDisabled()
  await expect(page.locator('audio')).toBeVisible()
  await expect
    .poll(() =>
      page
        .locator('audio')
        .evaluate(
          (element: HTMLAudioElement) => Number.isFinite(element.duration) && element.duration > 0,
        ),
    )
    .toBe(true)
  await page.locator('audio').evaluate((element: HTMLAudioElement) => element.play())
  await expect(page.getByText('933', { exact: true })).toBeVisible()
  await expect(page.getByText('0.52 seconds', { exact: true })).toBeVisible()
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download MP3' }).click()
  const download = await downloadEvent
  expect(download.suggestedFilename()).toMatch(/^voice-[a-f0-9-]+\.mp3$/)
  await page.getByRole('button', { name: 'Save to local library' }).click()
  await expect(page.getByRole('button', { name: 'Saved locally' })).toBeDisabled()
  await expect(page.getByText('Reported character-cost: 27', { exact: true })).toBeVisible()
  expect(calls.paidRequests()).toBe(1)
  // Saved assets remain visible in Library and reopen through the protected audio path.
  await page.goto('/library')
  // A full browser reload intentionally clears the in-memory token; unlock again to load history.
  await expect(
    page.getByText('Unlock Voice Studio with your local access token to view saved audio.'),
  ).toBeVisible()
  await page.goto('/studio')
  await unlock(page)
  const openMenu = page.getByRole('button', { name: 'Open navigation' })
  if (await openMenu.isVisible()) await openMenu.click()
  await page.getByRole('link', { name: 'Library', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Local audio assets', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open saved audio' })).toBeVisible()
  const stored = await page.evaluate(() => ({
    local: { ...localStorage },
    session: { ...sessionStorage },
  }))
  expect(JSON.stringify(stored)).not.toContain(localToken)
  expect(JSON.stringify(stored)).not.toContain('Across the Earth')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
test('models expose only supported controls and custom pricing keeps estimates unavailable', async ({
  page,
}) => {
  await mockVoiceApi(page, { limited: true, enabled: false })
  await page.goto('/studio')
  await unlock(page)
  await expect(
    page.getByText('The API key does not have permission for subscription data.'),
  ).toBeVisible()
  await expect(page.getByText('Unavailable · no balance assumed')).toBeVisible()
  await page.getByLabel('Model', { exact: true }).selectOption('eleven_v3')
  await expect(page.getByLabel('Stability')).toHaveAttribute('step', '0.5')
  await expect(page.getByLabel('Speed', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Similarity', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Load more voices' }).click()
  await page.getByLabel('Voice', { exact: true }).selectOption('custom_voice')
  await expect(page.locator('.voice-cost strong')).toHaveText('Unavailable')
  await expect(page.getByRole('button', { name: 'Review generation' })).toBeDisabled()
})
test('rate-limit errors stay visible without an automatic paid retry', async ({ page }) => {
  const calls = await mockVoiceApi(page, {
    generationError: {
      code: 'RATE_LIMITED',
      message: 'ElevenLabs rate limited this request. No automatic retry was made.',
    },
  })
  await page.goto('/studio')
  await unlock(page)
  await page.getByLabel('Script', { exact: false }).fill(`A short narration ${randomUUID()}.`)
  await page.getByRole('button', { name: 'Review generation' }).click()
  await page.getByRole('button', { name: 'Confirm & generate' }).click()
  await expect(page.getByRole('alert')).toContainText('RATE_LIMITED')
  await expect(page.getByRole('alert')).toContainText('No automatic retry')
  expect(calls.paidRequests()).toBe(1)
  await page.getByRole('button', { name: 'Refresh generation history' }).click()
  expect(calls.paidRequests()).toBe(1)
})
