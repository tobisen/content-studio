import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { runFlowPageTask } from '../../apps/extension/src/flow-page'
import { flowPromptResultSchema } from '../../apps/extension/src/flow-prompt-contract'
import type { FlowPromptRequest } from '../../apps/extension/src/flow-prompt-contract'

const url = 'https://flow.google.com/offline-prompt-fixture'
const nonce = 'a'.repeat(32)
const editor =
  '<div id="private-editor-id" contenteditable="true" role="textbox" aria-label="Beskriv din video" aria-multiline="true" style="min-height:60px;width:400px"></div>'
async function setup(page: Page, body = editor, script = '') {
  await page.context().route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<body>${body}<button id="generate" onclick="window.submits++">Generera</button><script>window.submits=0;window.inputs=0;window.model='';document.addEventListener('input',e=>{window.inputs++;window.model=e.target.innerText});${script}</script></body>`,
    }),
  )
  await page.goto(url)
}
async function run(page: Page, request: FlowPromptRequest) {
  return flowPromptResultSchema.parse(
    await page.evaluate<Awaited<ReturnType<typeof runFlowPageTask>>, FlowPromptRequest>(
      runFlowPageTask,
      request,
    ),
  )
}
function insert(text: string, replace = false): FlowPromptRequest {
  return { action: 'prompt-insert', nonce, text, replace, deadline: Date.now() + 3500 }
}

test('owner-observed Swedish editor supports standard beforeinput/input, exact multiline text and re-render/blur persistence without submission', async ({
  page,
}) => {
  await setup(
    page,
    editor,
    `document.querySelector('[contenteditable]').addEventListener('blur',e=>{const copy=e.target.cloneNode(false);copy.textContent=window.model;copy.style.whiteSpace='pre-wrap';e.target.replaceWith(copy)})`,
  )
  const text = '  First line\n\nSvensk idé <b>literal HTML</b>\nLast line  \n'
  expect(await run(page, { action: 'prompt-check' })).toMatchObject({
    status: 'ready',
    eligibleEditors: 1,
    existingContent: false,
  })
  const result = await run(page, insert(text))
  expect(result).toMatchObject({
    status: 'inserted',
    immediateMatch: true,
    persistedMatch: true,
    submissionPerformed: false,
  })
  expect(await page.locator('[contenteditable]').innerText()).toBe(text)
  expect(await page.locator('b').count()).toBe(0)
  expect(await page.evaluate('window.inputs')).toBe(1)
  expect(await page.evaluate('window.model')).toBe(text)
  expect(await page.evaluate('window.submits')).toBe(0)
  for (const secret of ['First line', 'private-editor', 'Svensk', '<b>', nonce])
    expect(JSON.stringify(result)).not.toContain(secret)
})
test('existing content requires explicit bound confirmation; a changed editor/value or intended prompt is protected', async ({
  page,
}) => {
  await setup(page, editor.replace('></div>', '>PRIVATE EXISTING TEXT</div>'))
  expect(await run(page, insert('new\nprompt'))).toMatchObject({
    status: 'confirmation-required',
    existingContent: true,
    immediateMatch: false,
  })
  expect(await page.evaluate('window.inputs')).toBe(0)
  expect(await page.locator('[contenteditable]').innerText()).toBe('PRIVATE EXISTING TEXT')
  expect((await run(page, insert('different prompt', true))).status).toBe('editor-changed')
  await run(page, insert('new\nprompt'))
  await page.locator('[contenteditable]').fill('Owner edited meanwhile')
  expect((await run(page, insert('new\nprompt', true))).status).toBe('editor-changed')
  expect(await page.locator('[contenteditable]').innerText()).toBe('Owner edited meanwhile')
  await run(page, insert('new\nprompt'))
  expect((await run(page, insert('new\nprompt', true))).status).toBe('inserted')
  expect(await page.locator('[contenteditable]').innerText()).toBe('new\nprompt')
  expect(await page.evaluate('window.submits')).toBe(0)
})
test('identical prompt is verified without a write or input event', async ({ page }) => {
  await setup(page, editor.replace('></div>', '>Same prompt</div>'))
  expect((await run(page, insert('Same prompt'))).status).toBe('already-present')
  expect(await page.evaluate('window.inputs')).toBe(0)
})
test('multiple eligible/unknown editors, read-only state, rich attachments and exhausted candidate budget fail closed', async ({
  page,
}) => {
  for (const [body, status] of [
    [editor + editor, 'ambiguous'],
    [
      editor +
        '<div contenteditable="true" role="textbox" style="height:50px">Unknown private editor</div>',
      'ambiguous',
    ],
    [editor.replace('role="textbox"', 'role="textbox" aria-readonly="true"'), 'unsupported-editor'],
    [
      editor.replace('></div>', '><span contenteditable="false">attachment</span></div>'),
      'unsupported-editor',
    ],
    [editor + '<textarea hidden></textarea>'.repeat(129), 'scan-limit'],
    [
      editor.replace('aria-label="Beskriv din video"', 'aria-label="Unrecognized private name"'),
      'unsupported-editor',
    ],
  ]) {
    await setup(page, body)
    expect((await run(page, insert('Do not write'))).status).toBe(status)
    expect(await page.evaluate('window.inputs')).toBe(0)
  }
})
test('hidden editors and unrelated search inputs do not defeat prompt-only uniqueness; general diagnostic limits are irrelevant', async ({
  page,
}) => {
  await setup(
    page,
    '<section></section>'.repeat(1300) +
      editor +
      editor.replace('contenteditable="true"', 'contenteditable="true" hidden') +
      '<input aria-label="Search projects" type="text">',
  )
  expect((await run(page, insert('Only the visible editor'))).status).toBe('inserted')
  expect(await page.locator('[contenteditable]:not([hidden])').innerText()).toBe(
    'Only the visible editor',
  )
})
test('cancelled beforeinput and beforeinput re-render never trigger a second mutation or automatic retry', async ({
  page,
}) => {
  await setup(
    page,
    editor,
    `document.querySelector('[contenteditable]').addEventListener('beforeinput',e=>e.preventDefault())`,
  )
  expect((await run(page, insert('No write'))).status).toBe('input-rejected')
  expect(await page.locator('[contenteditable]').innerText()).toBe('')
  expect(await page.evaluate('window.inputs')).toBe(0)
  await setup(
    page,
    editor,
    `document.querySelector('[contenteditable]').addEventListener('beforeinput',e=>{const copy=e.target.cloneNode(false);e.target.replaceWith(copy)})`,
  )
  expect((await run(page, insert('No write'))).status).toBe('editor-changed')
  expect(await page.locator('[contenteditable]').innerText()).toBe('')
})
test('immediate or delayed controlled-editor rejection is reported without false verification', async ({
  page,
}) => {
  await setup(
    page,
    editor,
    `document.querySelector('[contenteditable]').addEventListener('input',e=>e.target.textContent='REJECTED')`,
  )
  expect(await run(page, insert('Expected'))).toMatchObject({
    status: 'verification-failed',
    immediateMatch: false,
    persistedMatch: false,
  })
  await setup(
    page,
    editor,
    `document.querySelector('[contenteditable]').addEventListener('blur',e=>setTimeout(()=>e.target.textContent='REVERTED',100))`,
  )
  expect(await run(page, insert('Expected'))).toMatchObject({
    status: 'verification-failed',
    immediateMatch: true,
    persistedMatch: false,
  })
})
test('cancel, expired dispatch, expired consent and context changes protect existing content', async ({
  page,
}) => {
  await setup(page, editor.replace('></div>', '>Original</div>'))
  await run(page, insert('Replacement'))
  await page.evaluate(runFlowPageTask, { action: 'prompt-cancel', nonce } as const)
  expect((await run(page, insert('Replacement', true))).status).toBe('cancelled')
  await page.reload()
  const stale = { ...insert('Replacement'), deadline: Date.now() - 1 }
  expect((await run(page, stale)).status).toBe('expired')
  await run(page, insert('Replacement'))
  await page.evaluate(() => history.pushState({}, '', '/other-private-project'))
  expect((await run(page, insert('Replacement', true))).status).toBe('editor-changed')
  expect(await page.locator('[contenteditable]').innerText()).toBe('Original')
  await page.reload()
  await page.clock.install()
  await run(page, insert('Replacement'))
  await page.clock.fastForward(30001)
  expect(
    (
      await run(page, {
        action: 'prompt-insert',
        nonce,
        text: 'Replacement',
        replace: true,
        deadline: await page.evaluate(() => Date.now() + 3500),
      })
    ).status,
  ).toBe('expired')
})
test('origin, frame and closed operation/text/nonce boundaries reject unsafe requests', async ({
  page,
}) => {
  await setup(page)
  for (const request of [
    { ...insert('test'), nonce: 'bad' },
    { ...insert('test'), nonce: undefined },
    { ...insert('test'), javascript: 'alert(1)' },
    { ...insert('test'), text: 'x'.repeat(24001) },
    { ...insert('test'), text: 'secret\0value' },
  ])
    expect(await page.evaluate(runFlowPageTask, request as FlowPromptRequest)).toBeNull()
  for (const target of [
    'https://evil.example/',
    'https://flow.google.com.evil.test/',
    'https://labs.google/fx/tools/image-fx',
  ]) {
    await page.goto(target)
    expect(await page.evaluate(runFlowPageTask, insert('test'))).toBeNull()
  }
  expect(await page.evaluate('window.submits')).toBe(0)
})

test('cancellation during persistence checks discards success without rolling back or retrying a page edit', async ({
  page,
}) => {
  await setup(page)
  const pending = run(page, insert('Explicitly inserted'))
  await expect(page.locator('[contenteditable]')).toHaveText('Explicitly inserted')
  await page.evaluate(runFlowPageTask, { action: 'prompt-cancel', nonce } as const)
  expect(await pending).toMatchObject({ status: 'cancelled', persistedMatch: false })
  expect(await page.evaluate('window.inputs')).toBe(1)
  expect(await page.evaluate('window.submits')).toBe(0)
})
test('a prompt inside a frame is outside the owner-observed mutation scope', async ({ page }) => {
  await page.context().route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: route.request().url() === url ? `<iframe src="${url}/frame"></iframe>` : editor,
    }),
  )
  await page.goto(url)
  await expect(page.frameLocator('iframe').locator('[contenteditable]')).toBeVisible()
  const frame = page.frames().find((frame) => frame !== page.mainFrame())!
  expect(
    await frame.evaluate<Awaited<ReturnType<typeof runFlowPageTask>>, FlowPromptRequest>(
      runFlowPageTask,
      { action: 'prompt-check' },
    ),
  ).toBeNull()
  expect((await run(page, insert('No frame write'))).status).toBe('not-found')
})

test('explicit read-only re-verification detects UI changes without rewriting cleared/changed content', async ({
  page,
}) => {
  await setup(page)
  await run(page, insert('Intended'))
  const verify = (): FlowPromptRequest => ({
    action: 'prompt-verify',
    nonce: 'b'.repeat(32),
    text: 'Intended',
    deadline: Date.now() + 3500,
  })
  expect((await run(page, verify())).status).toBe('verified')
  await page.locator('[contenteditable]').fill('Owner changed text')
  const before = await page.evaluate('window.inputs')
  expect((await run(page, verify())).status).toBe('verification-failed')
  expect(await page.locator('[contenteditable]').innerText()).toBe('Owner changed text')
  expect(await page.evaluate('window.inputs')).toBe(before)
})

test('whitespace-only existing text is protected and confirmation accepted just before expiry can finish verification', async ({
  page,
}) => {
  await setup(page, editor.replace('></div>', '>   </div>'))
  await page.clock.install()
  expect((await run(page, insert('Intended'))).status).toBe('confirmation-required')
  expect(await page.evaluate('window.inputs')).toBe(0)
  await page.clock.fastForward(29500)
  const pending = run(page, {
    action: 'prompt-insert',
    nonce,
    text: 'Intended',
    replace: true,
    deadline: await page.evaluate(() => Date.now() + 3500),
  })
  await expect(page.locator('[contenteditable]')).toHaveText('Intended')
  await page.clock.runFor(1100)
  expect((await pending).status).toBe('inserted')
})
