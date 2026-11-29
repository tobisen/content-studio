import { test, expect } from '@playwright/test'
import {
  collectFlowDiagnostic,
  flowDiagnosticSchema,
} from '../../apps/extension/src/flow-diagnostic'

// Offline fixture only: every request is intercepted before network. No live Flow editor is opened.
const html = `<!doctype html><html><body><style>[role=progressbar]{height:10px;width:100px}[contenteditable]{min-height:20px}video{height:40px;width:80px}</style>
<header><button aria-label="Account owner@example.test">Owner private account</button></header>
<input type="password" aria-label="Prompt" value="private-password">
<input type="email" aria-label="Prompt" value="owner@example.test">
<input type="text" autocomplete="username" aria-label="Prompt" value="private-username">
<p>Unrelated private page content</p>
<textarea aria-label="Prompt">Private multiline\nprompt content</textarea>
<div contenteditable="true" role="textbox" aria-label="Describe your scene">Private rich\neditor</div>
<div contenteditable="true" role="textbox"></div>
<button aria-label="Model">Current unknown model</button>
<select aria-label="Aspect ratio"><option>9:16</option></select>
<input type="number" aria-label="Duration" value="8">
<button aria-label="Number of outputs">4</button>
<button aria-label="Credit cost">999 private balance</button>
<button aria-label="Generate" onclick="window.submissions++">Generate</button>
<div role="progressbar" aria-label="Generation progress" aria-valuenow="55"></div>
<div role="progressbar" aria-label="Account storage"></div>
<button aria-label="Download video">Download</button>
<a download="private-filename.mp4" href="https://private.example.test/signed?token=secret" aria-label="Download">Download</a>
<video></video>
<textarea hidden aria-label="Prompt">Hidden prompt</textarea>
<button aria-label="Account owner@example.test">Settings</button>
<script>window.submissions=0</script>
</body></html>`
test('offline semantic diagnostic reports relevant roles/control types while excluding private values and performing no actions', async ({
  page,
  context,
}) => {
  let blocked = 0
  await context.route('**/*', (route) =>
    route.request().url() === 'https://flow.google.com/offline-diagnostic-fixture'
      ? route.fulfill({ contentType: 'text/html', body: html })
      : (blocked++, route.abort()),
  )
  await page.goto('https://flow.google.com/offline-diagnostic-fixture')
  const before = await page.locator('textarea').first().inputValue()
  const value = flowDiagnosticSchema.parse(
    await page.evaluate<Awaited<ReturnType<typeof collectFlowDiagnostic>>, { action: 'scan' }>(
      collectFlowDiagnostic,
      { action: 'scan' },
    ),
  )
  expect(value.controls).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: 'prompt',
        controlType: 'textarea',
        role: 'textbox',
        label: 'Prompt',
      }),
      expect.objectContaining({ kind: 'prompt', controlType: 'contenteditable', role: 'textbox' }),
      expect.objectContaining({ kind: 'unlabelled-editor', controlType: 'contenteditable' }),
      expect.objectContaining({ kind: 'aspect-ratio', role: 'combobox' }),
      expect.objectContaining({ kind: 'duration', role: 'spinbutton' }),
      expect.objectContaining({ kind: 'generation-progress', role: 'progressbar' }),
      expect.objectContaining({ kind: 'download', role: 'link' }),
    ]),
  )
  expect(value.controls.filter((control) => control.kind === 'prompt')).toHaveLength(2)
  const serialized = JSON.stringify(value)
  for (const secret of [
    'private',
    'owner@',
    '999',
    'signed',
    '55',
    '9:16',
    'Hidden prompt',
    'Current unknown model',
  ])
    expect(serialized).not.toContain(secret)
  expect(value.interfaceVerified).toBe(false)
  expect(value.settingsVerified).toBe(false)
  expect(value.generationObserved).toBe(false)
  expect(await page.locator('textarea').first().inputValue()).toBe(before)
  expect(await page.evaluate('window.submissions')).toBe(0)
  expect(blocked).toBe(0)
})
test('diagnostic self-guard rejects unrelated origins/paths, including the query-to-injection navigation race', async ({
  page,
  context,
}) => {
  await context.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: html }))
  for (const url of [
    'https://evil.test/',
    'https://flow.google.com.evil.test/',
    'https://labs.google/fx/tools/image-fx',
  ]) {
    await page.goto(url)
    expect(
      await page.evaluate<Awaited<ReturnType<typeof collectFlowDiagnostic>>, { action: 'scan' }>(
        collectFlowDiagnostic,
        { action: 'scan' },
      ),
    ).toBeNull()
  }
})
test('diagnostic scan and report stay bounded on large or unfamiliar interfaces', async ({
  page,
  context,
}) => {
  await context.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<body>' + '<button aria-label="Generate">Generate</button>'.repeat(2000) + '</body>',
    }),
  )
  await page.goto('https://flow.google.com/offline-diagnostic-fixture')
  const value = flowDiagnosticSchema.parse(
    await page.evaluate<Awaited<ReturnType<typeof collectFlowDiagnostic>>, { action: 'scan' }>(
      collectFlowDiagnostic,
      { action: 'scan' },
    ),
  )
  expect(value.truncated).toBe(true)
  expect(value.controls.length).toBeLessThanOrEqual(40)
  expect(value.scannedElements).toBeLessThanOrEqual(1000)
  expect(JSON.stringify(value, null, 2).length).toBeLessThan(50000)
})
