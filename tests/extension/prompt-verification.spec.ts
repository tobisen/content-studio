import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { runFlowPageTask } from '../../apps/extension/src/flow-page'
import {
  flowPromptResultSchema,
  promptVerificationExportSchema,
} from '../../apps/extension/src/flow-prompt-contract'
import type { FlowPromptRequest } from '../../apps/extension/src/flow-prompt-contract'
const url = 'https://flow.google.com/offline-verification-fixture'
const nonce = 'c'.repeat(32)
const markup =
  '<div id="PRIVATE_EDITOR_ID" data-testid="PRIVATE_ACCOUNT" role="textbox" aria-label="Beskriv din video" contenteditable="true" aria-multiline="true" style="min-height:50px;width:300px"></div>'
async function setup(page: Page, script = '', body = markup) {
  await page.context().route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `${body}<button onclick="window.submits++">Generate</button><script>window.inputs=0;window.submits=0;const editor=document.querySelector('[contenteditable]');editor.addEventListener('input',()=>window.inputs++);${script}</script>`,
    }),
  )
  await page.goto(url)
}
function request(
  text: string,
  action: 'prompt-insert' | 'prompt-verify' = 'prompt-insert',
): FlowPromptRequest {
  return action === 'prompt-insert'
    ? { action, nonce, text, replace: false, deadline: Date.now() + 3500 }
    : { action, nonce, text, deadline: Date.now() + 3500 }
}
async function run(page: Page, value: FlowPromptRequest) {
  return flowPromptResultSchema.parse(
    await page.evaluate<Awaited<ReturnType<typeof runFlowPageTask>>, FlowPromptRequest>(
      runFlowPageTask,
      value,
    ),
  )
}
const paragraphs = `function paragraphs(text, tag='p') {return text.split('\\n').map(line=>{const el=document.createElement(tag);el.dataset.privateAccount='PRIVATE';el.append(line?document.createTextNode(line):document.createElement('br'));return el})}`

test('paragraph and empty-paragraph serialization survives re-render and focus changes with an explicit representation verdict', async ({
  page,
}) => {
  await setup(
    page,
    `${paragraphs};editor.addEventListener('input',e=>{window.intended=e.data;editor.replaceChildren(...paragraphs(e.data))});editor.addEventListener('blur',()=>setTimeout(()=>{const copy=editor.cloneNode(false);copy.replaceChildren(...paragraphs(window.intended));editor.replaceWith(copy)},0))`,
  )
  const text = 'ARCTIC_PRIVATE_SENTENCE\n\nSnow remains untouched'
  const result = await run(page, request(text))
  expect(result).toMatchObject({
    status: 'inserted',
    immediateMatch: true,
    persistedMatch: true,
    verification: { outcome: 'representation-equivalent' },
  })
  const last = result.verification.observations.at(-1)!
  expect(last.categories).toContain('paragraph-boundaries')
  expect(last.structure).toMatchObject({ paragraphs: 3, nodeReplaced: true })
  expect(last.logicalText?.lines).toBe(3)
  expect(last.textContent?.lines).toBe(1)
  expect(last.innerText!.lines).toBeGreaterThan(3)
  const exported = promptVerificationExportSchema.parse({
    version: 1,
    verification: result.verification,
  })
  for (const secret of [
    text,
    'ARCTIC_PRIVATE',
    'Snow remains',
    'PRIVATE_EDITOR_ID',
    'PRIVATE_ACCOUNT',
    nonce,
    url,
    'data-private-account',
  ])
    expect(JSON.stringify(exported)).not.toContain(secret)
  expect(await page.evaluate('window.inputs')).toBe(1)
  expect(await page.evaluate('window.submits')).toBe(0)
})
test('one-for-one NBSP and canonical Unicode equivalents are distinct from exact text and preserve indentation and blank lines', async ({
  page,
}) => {
  await setup(
    page,
    `editor.addEventListener('input',e=>{editor.style.whiteSpace='pre-wrap';editor.textContent=e.data.normalize('NFD').replace(/ /g,'\u00a0')})`,
  )
  const text = 'Å Arctic fox\n\n  Café'
  const result = await run(page, request(text))
  expect(result.status).toBe('inserted')
  expect(result.verification.outcome).toBe('representation-equivalent')
  expect(result.verification.observations[0]!.categories).toEqual(
    expect.arrayContaining(['non-breaking-spaces', 'unicode-canonical']),
  )
  expect(result.verification.observations[0]!.logicalText?.lines).toBe(3)
})
test('explicit BR insertion preserves multiline text when the application removes the temporary whitespace style', async ({
  page,
}) => {
  await setup(
    page,
    `editor.addEventListener('input',()=>editor.querySelector('span').removeAttribute('style'))`,
  )
  const result = await run(page, request('North\n\nFox'))
  expect(result.verification.outcome).toBe('exact')
  expect(result.persistedMatch).toBe(true)
  expect(await page.locator('[contenteditable]').innerText()).toBe('North\n\nFox')
  expect(result.verification.observations[0]).toMatchObject({
    textContent: { lines: 1 },
    logicalText: { lines: 3 },
    innerText: { lines: 3 },
    structure: { breaks: 2 },
  })
})
test('delayed whitespace collapse remains a formatting failure and records before/after structure rather than accepting textContent alone', async ({
  page,
}) => {
  await setup(
    page,
    `editor.addEventListener('blur',()=>setTimeout(()=>editor.querySelector('span').removeAttribute('style'),100))`,
  )
  const result = await run(page, request('  North  fox\n    Snow'))
  expect(result).toMatchObject({
    status: 'verification-failed',
    immediateMatch: true,
    persistedMatch: false,
  })
  expect(result.verification.observations[0]!.structure!.preservingWhitespaceNodes).toBeGreaterThan(
    0,
  )
  const last = result.verification.observations.at(-1)!
  expect(last.structure?.preservingWhitespaceNodes).toBe(0)
  expect(last.categories).toContain('horizontal-whitespace-change')
  expect(last.categories).toContain('rendered-formatting-change')
  expect(await page.evaluate('window.inputs')).toBe(1)
})
test('rendered paragraph spacing cannot stand in for a missing intentional empty paragraph', async ({
  page,
}) => {
  await setup(
    page,
    `${paragraphs};editor.addEventListener('input',e=>editor.replaceChildren(...paragraphs(e.data.split('\\n').filter(Boolean).join('\\n'))))`,
  )
  const text = 'North\n\nFox',
    result = await run(page, request(text))
  expect(await page.locator('[contenteditable]').innerText()).toBe(text)
  expect(result).toMatchObject({
    status: 'verification-failed',
    persistedMatch: false,
    verification: { outcome: 'mismatch' },
  })
  expect(result.verification.observations[0]).toMatchObject({
    logicalText: { lines: 2 },
    innerText: { lines: 3 },
  })
  expect(result.verification.observations[0]!.categories).toContain('line-break-change')
})
test('missing words, changed order/case/punctuation, tabs, whitespace and unmarked invisible characters are never normalized into success', async ({
  page,
}) => {
  for (const [text, change, category] of [
    ['Arctic fox watches silent snow', "e.data.replace('silent ','')", 'content-loss'],
    ['Arctic fox watches snow', "'fox Arctic watches snow'", 'content-changed'],
    ['Arctic fox.', 'e.data.toUpperCase()', 'content-changed'],
    ['Arctic fox.', "e.data.replace('.','!')", 'content-changed'],
    ['North\nFox', "e.data.replace(/\\n/g,' ')", 'line-break-change'],
    ['  North  fox', "e.data.trim().replace(/ +/g,' ')", 'horizontal-whitespace-change'],
    ['North\tFox', "e.data.replace(/\\t/g,' ')", 'horizontal-whitespace-change'],
    ['North Fox', "e.data.replace(' ','\\u200b ')", 'invisible-character-change'],
  ]) {
    await setup(
      page,
      `editor.addEventListener('input',e=>{editor.style.whiteSpace='pre-wrap';editor.textContent=${change}})`,
    )
    const result = await run(page, request(text!))
    expect(result.status).toBe('verification-failed')
    expect(result.verification.observations[0]!.categories).toContain(category)
    expect(await page.evaluate('window.inputs')).toBe(1)
    expect(await page.evaluate('window.submits')).toBe(0)
  }
})
test('explicit trailing paragraphs are preserved but arbitrary trailing breaks are never trimmed', async ({
  page,
}) => {
  await setup(
    page,
    `${paragraphs};editor.addEventListener('input',e=>editor.replaceChildren(...paragraphs(e.data)))`,
  )
  expect((await run(page, request('North\n'))).verification.outcome).toBe(
    'representation-equivalent',
  )
  for (const [text, change] of [
    ['North', "e.data+'\\n'"],
    ['North\n', 'e.data.trimEnd()'],
  ]) {
    await setup(
      page,
      `${paragraphs};editor.addEventListener('input',e=>editor.replaceChildren(...paragraphs(${change})))`,
    )
    const result = await run(page, request(text!))
    expect(result.status).toBe('verification-failed')
    expect(result.verification.observations[0]!.categories).toContain('line-break-change')
  }
})
test('hidden words, unsupported structures and excessive depth are diagnosed rather than trusted via another text view', async ({
  page,
}) => {
  await setup(
    page,
    `editor.addEventListener('input',e=>{editor.replaceChildren(document.createTextNode('North '));const hidden=document.createElement('span');hidden.hidden=true;hidden.textContent='SECRET';editor.append(hidden)})`,
  )
  const result = await run(page, request('North SECRET'))
  expect(result.verification.outcome).toBe('unavailable')
  expect(result.verification.observations[0]!.categories).toContain('hidden-content')
  expect(result.verification.observations[0]!.structure?.hiddenTextNodes).toBe(1)
  expect(JSON.stringify(result)).not.toContain('SECRET')
  await setup(
    page,
    '',
    markup.replace(
      '></div>',
      '>' + '<span>'.repeat(40) + 'North' + '</span>'.repeat(40) + '</div>',
    ),
  )
  const deep = await run(page, request('North', 'prompt-verify'))
  expect(deep.status).toBe('verification-failed')
  expect(deep.verification.observations[0]!.categories).toContain('comparison-limit')
  expect(await page.evaluate('window.inputs')).toBe(0)
})
test('replacement still binds exact raw textContent even when an owner change leaves innerText unchanged', async ({
  page,
}) => {
  await setup(page, '', markup.replace('></div>', '>North<span hidden>OLD_PRIVATE</span></div>'))
  expect((await run(page, request('Replacement'))).status).toBe('confirmation-required')
  await page.locator('[hidden]').evaluate((el) => (el.textContent = 'NEW_PRIVATE'))
  const result = await run(page, {
    action: 'prompt-insert',
    nonce,
    text: 'Replacement',
    replace: true,
    deadline: Date.now() + 3500,
  })
  expect(result.status).toBe('editor-changed')
  expect(await page.evaluate('window.inputs')).toBe(0)
  expect(await page.locator('[contenteditable]').innerText()).toBe('North')
})

test('rendered paragraph separators do not consume the unchanged prompt-text limit', async ({
  page,
}) => {
  const lines = Array.from({ length: 300 }, () => 'A'.repeat(79)),
    intended = lines.join('\n')
  await setup(
    page,
    '',
    markup.replace('></div>', '>' + lines.map((line) => `<p>${line}</p>`).join('') + '</div>'),
  )
  const result = await run(page, request(intended, 'prompt-verify'))
  expect(result.status).toBe('verified')
  expect(result.verification.outcome).toBe('representation-equivalent')
  expect(result.verification.expected?.characters).toBeLessThanOrEqual(24000)
  expect(result.verification.observations[0]!.innerText!.characters).toBeGreaterThan(24000)
  expect(result.verification.observations[0]!.logicalText?.characters).toBe(intended.length)
  expect(await page.evaluate('window.inputs')).toBe(0)
})

test('new non-editable islands after input remain refused and are counted in the diagnostic', async ({
  page,
}) => {
  await setup(
    page,
    `editor.addEventListener('input',()=>{const island=document.createElement('span');island.contentEditable='false';editor.append(island)})`,
  )
  const result = await run(page, request('North Fox'))
  expect(result.status).toBe('verification-failed')
  expect(result.verification.outcome).toBe('unavailable')
  expect(result.verification.observations[0]!.structure?.nonEditableIslands).toBe(1)
  expect(result.verification.observations[0]!.categories).toContain('editor-unavailable')
  expect(await page.evaluate('window.inputs')).toBe(1)
})

test('explicit BR creation respects the existing editor complexity cap before dispatching input or overwriting', async ({
  page,
}) => {
  await setup(page)
  const result = await run(page, request(Array.from({ length: 513 }, () => 'North').join('\n')))
  expect(result.status).toBe('unsupported-editor')
  expect(result.verification.outcome).toBe('unavailable')
  expect(result.verification.observations[0]!.categories).toContain('comparison-limit')
  expect(await page.locator('[contenteditable]').innerText()).toBe('')
  expect(await page.evaluate('window.inputs')).toBe(0)
})
