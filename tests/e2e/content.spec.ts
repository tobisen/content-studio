import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { contentBrief, samplePackage } from '../fixtures/content'
import { localToken } from '../fixtures/elevenlabs'
import type { Production } from '../../packages/core/src/index'
// One focused data-integrity/handoff flow; basic navigation/visual regressions are manual.
test('production versions, exports and narration handoff preserve content without paid audio', async ({
  page,
}) => {
  let productions: Production[] = []
  let paidAudio = 0
  await page.route('**/api/openai/config', (route) =>
    route.fulfill({
      json: {
        configured: true,
        generationEnabled: true,
        localAccessConfigured: true,
        models: ['gpt-6.1-terra'],
        pricing: {},
        maxInputTokens: 16000,
        maxOutputTokens: 6000,
        maxRequestUsd: 0.1,
        monthlyBudgetUsd: 1,
        timeoutMs: 90000,
        billing: 'unavailable',
      },
    }),
  )
  await page.route('**/api/content/**', async (route) => {
    const url = new URL(route.request().url())
    expect(route.request().headers().authorization).toBe(`Bearer ${localToken}`)
    if (url.pathname.endsWith('/workspace'))
      return route.fulfill({
        json: {
          productions,
          profiles: {},
          economy: {
            period: '2026-11',
            budgetUsd: 1,
            committedUsd: 0,
            remainingUsd: 1,
            actualBillingUsd: null,
            records: [],
          },
        },
      })
    const body = route.request().postDataJSON()
    if (url.pathname.endsWith('/productions')) {
      const now = new Date().toISOString()
      const p: Production = {
        id: randomUUID(),
        channelId: body.channelId,
        status: 'draft',
        brief: body.brief,
        createdAt: now,
        updatedAt: now,
        versions: [
          { version: 1, source: 'manual', createdAt: now, content: structuredClone(samplePackage) },
        ],
      }
      productions = [p]
      return route.fulfill({ json: p })
    }
    if (url.pathname.endsWith('/quote'))
      return route.fulfill({
        json: {
          model: body.model,
          pricing: {},
          inputTokenUpperBound: 10000,
          maxInputTokens: 16000,
          maxOutputTokens: 6000,
          reservationUsd: 0.07,
        },
      })
    if (url.pathname.endsWith('/generate')) {
      expect(body.confirmed).toBe(true)
      const p = productions[0]!
      p.versions.push({
        version: 2,
        source: 'generated',
        createdAt: new Date().toISOString(),
        content: structuredClone(samplePackage),
      })
      return route.fulfill({ json: p })
    }
    if (url.pathname.endsWith('/save')) {
      const p = productions[0]!
      expect(body.baseVersion).toBe(p.versions.at(-1)!.version)
      p.versions.push({
        version: p.versions.length + 1,
        source: 'edited',
        createdAt: new Date().toISOString(),
        content: body.content,
      })
      p.status = body.status
      return route.fulfill({ json: p })
    }
    throw new Error('Unexpected content endpoint')
  })
  await page.route('**/api/voice/generations', async (route) => {
    paidAudio++
    await route.abort()
  })
  await page.goto('/content')
  await page.getByLabel('Local access token', { exact: true }).fill(localToken)
  await page.getByRole('button', { name: 'Unlock workspace', exact: true }).click()
  await page.getByLabel('Content idea or topic').fill(contentBrief.idea)
  await page.getByRole('button', { name: 'Review AI generation' }).click()
  await expect(page.getByRole('dialog')).toContainText('USD 0.070000')
  await page.getByRole('button', { name: 'Confirm & generate package' }).click()
  await expect(page.getByLabel('Complete narration script')).toHaveValue(
    samplePackage.narration.script,
  )
  const edited = samplePackage.narration.script + ' Edited locally.'
  await page.getByLabel('Complete narration script').fill(edited)
  await page.getByRole('button', { name: 'Save new version', exact: true }).click()
  await expect(page.getByText('Version saved locally.', { exact: true })).toBeVisible()
  const jsonEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export JSON' }).click()
  const json = await jsonEvent
  const jsonPath = await json.path()
  expect(jsonPath).not.toBeNull()
  const exported = JSON.parse(await readFile(jsonPath!, 'utf8'))
  expect(exported.versions.at(-1).content.narration.script).toBe(edited)
  expect(exported.narrationMetrics.characterCount).toBe(Array.from(edited).length)
  const mdEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export Markdown' }).click()
  const md = await mdEvent
  expect(await readFile((await md.path())!, 'utf8')).toContain('not independently verified')
  await page.reload()
  await page.getByLabel('Local access token', { exact: true }).fill(localToken)
  await page.getByRole('button', { name: 'Unlock workspace', exact: true }).click()
  await page.getByLabel('Open production').selectOption(productions[0]!.id)
  await expect(page.getByLabel('Complete narration script')).toHaveValue(edited)
  await page.getByRole('button', { name: 'Save & send narration to Voice Studio' }).click()
  await expect(page).toHaveURL(/\/studio$/)
  await expect(page.locator('#voice-script')).toHaveValue(edited)
  await expect(page.getByText(/Narration exceeds the 500-character/)).toBeVisible()
  await expect(page.getByText(/Narration from production/)).toContainText(productions[0]!.id)
  expect(paidAudio).toBe(0)
})
