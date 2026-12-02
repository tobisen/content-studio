import { test, expect, chromium } from '@playwright/test'
import { cp, mkdtemp, readdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createApp } from '../../apps/api/src/app'
import { parseEnv } from '../../apps/api/src/env'
import { contentBrief, samplePackage } from '../fixtures/content'
import type { Production } from '../../packages/core/src/index'
import { nativePanel } from './native-panel'
import { promptVerificationExportSchema } from '../../apps/extension/src/flow-prompt-contract'

test('native toolbar grants, retains, revokes and restores side-panel access; optional grant requires Chrome consent', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cs-native-panel-')),
    extension = join(root, 'extension')
  // Only the loopback test port differs in this disposable build. Never contact owner's API.
  await cp(resolve('apps/extension/dist'), extension, { recursive: true })
  for (const path of [
    join(extension, 'manifest.json'),
    ...(await readdir(join(extension, 'assets')))
      .filter((name) => name.endsWith('.js'))
      .map((name) => join(extension, 'assets', name)),
  ])
    await writeFile(
      path,
      (await readFile(path, 'utf8')).replaceAll('http://127.0.0.1:3001', 'http://127.0.0.1:5303'),
    )
  const context = await chromium.launchPersistentContext(join(root, 'profile'), {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [
      '--enable-unsafe-extension-debugging',
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
    ],
  })
  let app: ReturnType<typeof createApp> | undefined
  try {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
    const id = new URL(worker.url()).host,
      token = 'native-panel-offline-fixture-local-token-32-characters'
    app = createApp(
      parseEnv({
        NODE_ENV: 'test',
        API_PORT: 5303,
        LOCAL_ACCESS_TOKEN: token,
        COMPANION_EXTENSION_ID: id,
        CONTENT_DATA_DIR: join(root, 'content'),
        MEDIA_DATA_DIR: join(root, 'media'),
        VOICE_DATA_DIR: join(root, 'voice'),
        OPENAI_API_KEY: '',
        ELEVENLABS_API_KEY: '',
        GOOGLE_API_KEY: '',
        OPENAI_ENABLE_GENERATION: 'false',
        ELEVENLABS_ENABLE_GENERATION: 'false',
        GOOGLE_VIDEO_ENABLE_GENERATION: 'false',
      }),
    )
    await app.listen({ host: '127.0.0.1', port: 5303 })
    const headers = {
      host: '127.0.0.1:5303',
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
    const fixtureUrl = 'https://flow.google.com/offline-native-access-fixture'
    await context.route('**/*', (route) => {
      if (
        [
          fixtureUrl,
          fixtureUrl + '/same-origin',
          'https://unrelated.example/offline-fixture',
        ].includes(route.request().url())
      )
        return route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: '<div role="textbox" contenteditable="true" aria-multiline="true" aria-label="Beskriv din video" style="width:400px;min-height:60px"></div><button aria-label="Generate" onclick="window.submits++">Generate</button><script>window.submits=0;window.inputs=0;document.addEventListener("input",()=>window.inputs++)</script>',
        })
      if (route.request().url().startsWith(`chrome-extension://${id}/`)) return route.continue()
      return route.abort()
    })
    const page = await context.newPage()
    await page.goto(fixtureUrl)
    const cdp = await context.browser()!.newBrowserCDPSession()
    async function toolbar() {
      const { targetInfos } = await cdp.send('Target.getTargets', {
        filter: [{ type: 'tab', exclude: false }],
      })
      const tab = targetInfos.find((target) => target.url === page.url())!
      await cdp.send('Extensions.triggerAction', { id, targetId: tab.targetId })
    }
    expect(
      await worker.evaluate('chrome.permissions.contains({origins:["https://flow.google.com/*"]})'),
    ).toBe(false)
    expect(
      await worker.evaluate(
        'chrome.tabs.query({active:true,currentWindow:true}).then(t=>!!t[0]?.url)',
      ),
    ).toBe(false)
    await toolbar()
    await expect
      .poll(async () => {
        const { targetInfos } = await cdp.send('Target.getTargets')
        return targetInfos.find(
          (target) => target.url === `chrome-extension://${id}/sidepanel.html`,
        )?.targetId
      })
      .not.toBeUndefined()
    const targets = await cdp.send('Target.getTargets')
    const panel = await nativePanel(
      cdp,
      targets.targetInfos.find(
        (target) => target.url === `chrome-extension://${id}/sidepanel.html`,
      )!.targetId,
    )
    const text = () => panel.evaluate<string>('document.body.innerText')
    const click = (label: string) =>
      panel.evaluate(
        `Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(label)}).click(); true`,
        true,
      )
    expect(
      await panel.evaluate(
        'chrome.tabs.query({active:true,currentWindow:true}).then(t=>t[0]?.url)',
      ),
    ).toBe(fixtureUrl)
    expect(
      await panel.evaluate('chrome.permissions.contains({origins:["https://flow.google.com/*"]})'),
    ).toBe(false)
    await expect.poll(text).toContain('Pair local workspace')
    await panel.evaluate(
      `document.querySelector('input[type=password]').value=${JSON.stringify(token)}; document.querySelector('input[type=password]').dispatchEvent(new Event('input',{bubbles:true})); true`,
    )
    await click('Pair local workspace')
    await expect.poll(text).toContain('Connected · local workspace')
    // Pairing status can render before the asynchronous workspace options arrive.
    await expect
      .poll(() =>
        panel.evaluate<boolean>(
          `Array.from(document.querySelector('select[aria-label="Saved production"]').options).some(option=>option.value===${JSON.stringify(production.id)})`,
        ),
      )
      .toBe(true)
    await panel.evaluate(
      `document.querySelector('select[aria-label="Saved production"]').value=${JSON.stringify(production.id)}; document.querySelector('select[aria-label="Saved production"]').dispatchEvent(new Event('change',{bubbles:true})); true`,
    )
    await expect.poll(text).toContain('Inspect Flow interface safely')
    await click('Check active Flow tab')
    await expect.poll(text).toContain('Google Flow tab detected.')
    await panel.evaluate("document.querySelector('details.diagnostic').open=true; true")
    await click('Inspect visible Flow controls')
    await expect.poll(text).toContain('Diagnostic only · interface and settings remain unverified.')
    await expect.poll(text).toContain('contenteditable')
    expect(await page.evaluate('window.submits')).toBe(0)
    // Real native panel -> serialized production picker -> native pointer input on the active tab.
    await panel.evaluate(
      `document.querySelector('select[aria-label="Control category"]').value='generate'; document.querySelector('select[aria-label="Control category"]').dispatchEvent(new Event('change',{bubbles:true})); true`,
    )
    await click('Identify Flow control')
    await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
    const generate = (await page.locator('button').boundingBox())!
    await page.mouse.click(generate.x + generate.width / 2, generate.y + generate.height / 2)
    await expect.poll(text).toContain('Identification: selected')
    await expect.poll(text).toContain('owner category generate')
    expect(await page.evaluate('window.submits')).toBe(0)
    await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
    await click('Identify Flow control')
    await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect.poll(text).toContain('Identification: cancelled')
    await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
    // Explicit combined action saves/prepares the scene, then runs the compiled input transaction.
    const intended = 'Offline native scene prompt\nSecond line with Swedish idé'
    await panel.evaluate(
      `document.querySelector('textarea').value=${JSON.stringify(intended)}; document.querySelector('textarea').dispatchEvent(new Event('input',{bubbles:true})); true`,
    )
    await click('Prepare & insert scene')
    await expect.poll(text).toContain('Prompt inserted. Read-back matched immediately')
    expect(await page.locator('[contenteditable]').innerText()).toBe(intended)
    expect(await page.evaluate('window.submits')).toBe(0)
    await click('Insert prompt into Flow')
    await expect.poll(text).toContain('The intended prompt is already present')
    expect(await page.evaluate('window.inputs')).toBe(1)
    await panel.evaluate(
      `document.querySelector('textarea').value='Replacement prompt'; document.querySelector('textarea').dispatchEvent(new Event('input',{bubbles:true})); true`,
    )
    await click('Insert prompt into Flow')
    await expect.poll(text).toContain('Flow contains an existing prompt')
    expect(await page.locator('[contenteditable]').innerText()).toBe(intended)
    await click('Keep existing prompt')
    await click('Insert prompt into Flow')
    await expect.poll(text).toContain('Flow contains an existing prompt')
    await click('Replace existing Flow prompt')
    await expect.poll(text).toContain('Prompt inserted. Read-back matched immediately')
    expect(await page.locator('[contenteditable]').innerText()).toBe('Replacement prompt')
    expect(await page.evaluate('window.submits')).toBe(0)
    await click('Verify prompt after UI changes')
    await expect.poll(text).toContain('Prompt verification passed after current UI updates')
    expect(await page.evaluate('window.inputs')).toBe(2)
    // A real native panel accepts a re-rendered paragraph representation without another edit.
    const represented = 'Replacement\nPRIVATE_NATIVE_LINE'
    await panel.evaluate(
      `document.querySelector('textarea').value=${JSON.stringify(represented)}; document.querySelector('textarea').dispatchEvent(new Event('input',{bubbles:true})); true`,
    )
    await page.locator('[contenteditable]').evaluate((el, lines) => {
      el.replaceChildren(
        ...lines.map((line) => {
          const p = document.createElement('p')
          p.textContent = line
          return p
        }),
      )
    }, represented.split('\n'))
    await click('Verify prompt after UI changes')
    await expect.poll(text).toContain('Harmless representation differences verified')
    await click('Insert prompt into Flow')
    await expect.poll(text).toContain('Prompt already present; no replacement was needed')
    expect(await page.evaluate('window.inputs')).toBe(2)
    expect(await page.evaluate('window.submits')).toBe(0)
    await cdp.send('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: root,
      eventsEnabled: true,
    })
    await panel.evaluate(
      `document.querySelector('[aria-label="Prompt verification diagnostics"]').open=true; true`,
    )
    await click('Export sanitized verification diagnostic')
    await expect.poll(async () => await readdir(root)).toContain('flow-prompt-verification.json')
    const exportedText = await readFile(join(root, 'flow-prompt-verification.json'), 'utf8')
    const exported = promptVerificationExportSchema.parse(JSON.parse(exportedText))
    expect(exported.verification.outcome).toBe('representation-equivalent')
    expect(exported.verification.observations).toHaveLength(4)
    for (const secret of ['Replacement', 'PRIVATE_NATIVE_LINE', token, production.id, fixtureUrl])
      expect(exportedText).not.toContain(secret)
    await page.goto(fixtureUrl + '/same-origin')
    expect(
      await panel.evaluate(
        'chrome.tabs.query({active:true,currentWindow:true}).then(t=>!!t[0]?.url)',
      ),
    ).toBe(true)
    await page.goto('https://unrelated.example/offline-fixture')
    await page.goto(fixtureUrl)
    await click('Check active Flow tab')
    await expect.poll(text).toContain('MISSING_PERMISSION:')
    await click('Inspect visible Flow controls')
    await expect.poll(text).toContain('MISSING_PERMISSION:')
    // A second real toolbar invocation restores the per-tab grant without saved host access.
    await toolbar()
    await click('Check active Flow tab')
    await expect.poll(text).toContain('Google Flow tab detected.')
    await click('Inspect visible Flow controls')
    await expect.poll(text).toContain('Diagnostic only · interface and settings remain unverified.')
    // Exercise the real permission request. Headless Chrome leaves its native consent UI pending;
    // do not bypass or silently auto-approve it. Owner acceptance/denial remains a manual check.
    await click('Grant Flow access')
    await expect
      .poll(() =>
        panel.evaluate(
          "Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Grant Flow access')?.disabled",
        ),
      )
      .toBe(true)
    expect(
      await panel.evaluate('chrome.permissions.contains({origins:["https://flow.google.com/*"]})'),
    ).toBe(false)
    await panel.close()
  } finally {
    await context.close()
    await app?.close()
    await rm(root, { recursive: true, force: true })
  }
})
