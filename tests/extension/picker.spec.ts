import { test, expect } from '@playwright/test'
import { runFlowPageTask } from '../../apps/extension/src/flow-page'
import { flowPickerSchema, flowDiagnosticSchema } from '../../apps/extension/src/flow-diagnostic'
import type { FlowPageRequest } from '../../apps/extension/src/flow-diagnostic'
function run(page: import('@playwright/test').Page, request: FlowPageRequest) {
  return page.evaluate<Awaited<ReturnType<typeof runFlowPageTask>>, FlowPageRequest>(
    runFlowPageTask,
    request,
  )
}
const url = 'https://flow.google.com/offline-picker-fixture'
const nonce = 'a'.repeat(32)
const fixture = `<!doctype html><body><style>button,textarea,[contenteditable]{display:block;width:220px;min-height:45px;margin:10px}iframe{width:300px;height:100px}video{width:10px;height:10px}</style>
<header><button id="generate-private-id" data-testid="private-credential-test-id" aria-label="Generera"><span>Skapa</span><svg><path></path></svg></button></header>
<div id="editor" role="textbox" contenteditable="plaintext-only" aria-label="Beskriv din video" aria-multiline="true">PRIVATE PROMPT\nSECOND LINE</div>
<input id="secret" type="password" aria-label="Prompt" value="PRIVATE PASSWORD">
<custom-editor id="shadow"></custom-editor>
<script>window.activations=0;window.inputs=0;
for(const type of ['pointerdown','mousedown','mouseup','click','dblclick','contextmenu'])document.addEventListener(type,e=>{if(e.target.closest?.('#generate-private-id'))window.activations++},true);
document.addEventListener('input',()=>window.inputs++);
document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<button aria-label="Modell" data-testid="PRIVATE SHADOW ID">PRIVATE MODEL VALUE</button>';
</script></body>`
async function setup(page: import('@playwright/test').Page) {
  await page
    .context()
    .route('**/*', (route) =>
      route.fulfill({ contentType: 'text/html; charset=utf-8', body: fixture }),
    )
  await page.goto(url)
}
test('picker highlights and suppresses native identification down/up/click/double-click instead of activating a Generate control', async ({
  page,
}) => {
  await setup(page)
  const box = (await page.locator('#generate-private-id').boundingBox())!
  const pending = run(page, { action: 'pick', nonce, category: 'generate' })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.locator('[data-content-studio-highlight]')).toBeVisible()
  await page.keyboard.press('Enter')
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  const report = flowPickerSchema.parse(await pending)
  expect(report.status).toBe('selected')
  expect(report.category).toBe('generate')
  expect(report.evidence).toMatchObject({
    kind: 'generate',
    label: 'Generate',
    role: 'button',
    tag: 'button',
    hasTestId: true,
  })
  expect(await page.evaluate('window.activations')).toBe(0)
  expect(await page.evaluate('window.inputs')).toBe(0)
  const json = JSON.stringify(report)
  for (const secret of ['PRIVATE', 'private-id', 'private-credential', nonce, 'Generera', 'Skapa'])
    expect(json).not.toContain(secret)
  await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
  await page.locator('#generate-private-id').click()
  expect(await page.evaluate('window.activations')).toBeGreaterThan(0)
})
test('picker captures multiline contenteditable and open-shadow structure without changing content or exposing raw labels/IDs/values', async ({
  page,
}) => {
  await setup(page)
  const before = await page.locator('#editor').innerHTML()
  const box = (await page.locator('#editor').boundingBox())!
  const pending = run(page, { action: 'pick', nonce, category: 'prompt' })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await page.mouse.click(box.x + 30, box.y + 20)
  const report = flowPickerSchema.parse(await pending)
  expect(report.evidence).toMatchObject({
    tag: 'div',
    role: 'textbox',
    controlType: 'contenteditable',
    contentEditable: 'plaintext-only',
    ariaMultiline: true,
    editable: true,
  })
  expect(await page.locator('#editor').innerHTML()).toBe(before)
  expect(await page.evaluate('window.inputs')).toBe(0)
  await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
  const shadowBox = (await page.locator('#shadow button').boundingBox())!
  const shadow = run(page, {
    action: 'pick',
    nonce: 'b'.repeat(32),
    category: 'model',
  })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await page.mouse.click(shadowBox.x + 20, shadowBox.y + 10)
  const shadowReport = flowPickerSchema.parse(await shadow)
  expect(shadowReport.evidence).toMatchObject({
    label: 'Model',
    controlType: 'button',
    shadowDepth: 1,
  })
  expect(JSON.stringify(shadowReport)).not.toContain('PRIVATE')
})
test('Escape, explicit cancellation and bounded expiry remove temporary listeners and overlays; sensitive controls are refused', async ({
  page,
}) => {
  await setup(page)
  const pending = run(page, { action: 'pick', nonce, category: 'prompt' })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await page.keyboard.press('Escape')
  expect(flowPickerSchema.parse(await pending).status).toBe('cancelled')
  await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
  const second = run(page, {
    action: 'pick',
    nonce: 'c'.repeat(32),
    category: 'model',
  })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await run(page, { action: 'cancel', nonce: 'c'.repeat(32) })
  expect(flowPickerSchema.parse(await second).status).toBe('cancelled')
  const box = (await page.locator('#secret').boundingBox())!
  const sensitive = run(page, {
    action: 'pick',
    nonce: 'd'.repeat(32),
    category: 'prompt',
  })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await page.mouse.click(box.x + 20, box.y + 20)
  const refused = flowPickerSchema.parse(await sensitive)
  expect(refused.status).toBe('refused')
  expect(refused.evidence).toBeNull()
  await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
  await page.clock.install()
  const expired = run(page, {
    action: 'pick',
    nonce: 'e'.repeat(32),
    category: 'download',
  })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await page.clock.fastForward(30001)
  expect(flowPickerSchema.parse(await expired).status).toBe('expired')
  await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
})
test('picker blocks cross-origin frame activation and reports an inaccessible boundary rather than reading private frame content', async ({
  page,
  context,
}) => {
  await context.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body:
        route.request().url() === url
          ? '<iframe style="width:300px;height:150px" src="https://different.example/private?secret=SIGNED"></iframe>'
          : '<button style="width:250px;height:100px" onclick="window.clicked=1">PRIVATE FRAME CONTENT</button><script>window.clicked=0</script>',
    }),
  )
  await page.goto(url)
  await expect(page.frameLocator('iframe').locator('button')).toBeVisible()
  const box = (await page.locator('iframe').boundingBox())!
  const pending = run(page, { action: 'pick', nonce, category: 'generate' })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await page.mouse.click(box.x + 30, box.y + 30)
  const report = flowPickerSchema.parse(await pending)
  expect(report.boundary).toBe('inaccessible-frame')
  expect(report.evidence?.controlType).toBe('frame')
  expect(JSON.stringify(report)).not.toContain('PRIVATE')
  expect(JSON.stringify(report)).not.toContain('SIGNED')
  const frame = page.frames().find((frame) => frame !== page.mainFrame())!
  expect(await frame.evaluate('window.clicked')).toBe(0)
})
test('picker enforces origin and closed operation/category/nonce inputs; cancelled-before-start session never arms', async ({
  page,
}) => {
  await setup(page)
  for (const request of [
    { action: 'pick', nonce: 'bad', category: 'prompt' },
    { action: 'pick', nonce, category: 'arbitrary' },
    { action: 'pick', nonce, category: 'prompt', javascript: 'window.clicked=1' },
  ])
    expect(await run(page, request as FlowPageRequest)).toBeNull()
  await run(page, { action: 'cancel', nonce })
  expect(
    flowPickerSchema.parse(await run(page, { action: 'pick', nonce, category: 'prompt' })).status,
  ).toBe('cancelled')
  await page.goto('https://unrelated.example/offline')
  expect(await run(page, { action: 'pick', nonce, category: 'prompt' })).toBeNull()
  await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
})
test('discovery recognizes Swedish/English controls, prioritizes editors over video samples and exposes unknown aggregates/shadow/frame limits', async ({
  page,
  context,
}) => {
  await context.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body:
        route.request().url() === url
          ? `<body><style>video{width:5px;height:5px}button,[role],textarea{min-height:20px}</style>${'<video></video>'.repeat(50)}<header><textarea aria-label="Beskriv din video"></textarea><button aria-label="Generera">Skapa</button></header><nav><button title="Ladda ned">Ladda ned</button></nav><div tabindex="0" role="combobox" aria-label="Modell"></div><button aria-label="Bildförhållande"></button><button aria-label="Längd"></button><button aria-label="Antal utdata"></button><button aria-label="Unknown private name"></button><div role="button" tabindex="0"></div><custom-controls></custom-controls><iframe src="${url}/frame" style="width:200px;height:40px"></iframe><script>document.querySelector('custom-controls').attachShadow({mode:'open'}).innerHTML='<button aria-label="Duration">Duration</button>'</script>`
          : '<textarea aria-label="Prompt"></textarea>',
    }),
  )
  await page.goto(url)
  await expect(page.frameLocator('iframe').locator('textarea')).toBeAttached()
  const report = flowDiagnosticSchema.parse(await run(page, { action: 'scan' }))
  for (const kind of [
    'prompt',
    'generate',
    'model',
    'aspect-ratio',
    'duration',
    'output-count',
    'download',
  ])
    expect(report.controls.some((control) => control.kind === kind)).toBe(true)
  expect(report.controls[0]?.controlType).not.toBe('video')
  expect(
    report.controls.filter((control) => control.controlType === 'video').length,
  ).toBeLessThanOrEqual(4)
  expect(report.visibleVideos).toBeGreaterThan(4)
  expect(report.unmatched.button).toBeGreaterThan(0)
  expect(report.unmatched['custom-control']).toBeGreaterThan(0)
  expect(report.boundaries.openShadowRoots).toBe(1)
  expect(report.boundaries.sameOriginFrames).toBe(1)
  expect(report.controls.some((control) => control.shadowDepth === 1)).toBe(true)
  expect(report.controls.some((control) => control.frameDepth === 1)).toBe(true)
  expect(JSON.stringify(report)).not.toContain('private name')
})

test('picker traverses same-origin frames, treats closed shadow as a boundary and cleans up on loss of focus/page lifecycle', async ({
  page,
  context,
}) => {
  await context.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body:
        route.request().url() === url
          ? `<iframe style="display:block;width:350px;height:100px" src="${url}/frame"></iframe><private-editor style="display:block;width:300px;height:60px"></private-editor><script>document.querySelector('private-editor').attachShadow({mode:'closed'}).innerHTML='<button>PRIVATE CLOSED VALUE</button>'</script>`
          : '<button style="width:250px;height:60px" aria-label="Generera" onclick="window.activations++">Generera</button><script>window.activations=0</script>',
    }),
  )
  await page.goto(url)
  const button = page.frameLocator('iframe').locator('button')
  await expect(button).toBeVisible()
  const box = (await button.boundingBox())!
  const pending = run(page, { action: 'pick', nonce, category: 'generate' })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await page.mouse.click(box.x + 30, box.y + 30)
  expect(flowPickerSchema.parse(await pending).evidence).toMatchObject({
    label: 'Generate',
    frameDepth: 1,
  })
  expect(await page.frames()[1]!.evaluate('window.activations')).toBe(0)
  await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
  const closedBox = (await page.locator('private-editor').boundingBox())!
  const closed = run(page, {
    action: 'pick',
    nonce: 'b'.repeat(32),
    category: 'prompt',
  })
  await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
  await page.mouse.click(closedBox.x + 20, closedBox.y + 20)
  const report = flowPickerSchema.parse(await closed)
  expect(report.boundary).toBe('none-or-closed-shadow')
  expect(report.evidence?.kind).toBe('unknown')
  expect(JSON.stringify(report)).not.toContain('PRIVATE')
  await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
  for (const type of ['blur', 'pagehide', 'pointercancel']) {
    const pending = run(page, {
      action: 'pick',
      nonce: 'c'.repeat(32),
      category: 'prompt',
    })
    await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
    await page.evaluate((type) => window.dispatchEvent(new Event(type)), type)
    expect(flowPickerSchema.parse(await pending).status).toBe('cancelled')
    await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
  }
})

test('discovery keeps production editors ahead of a candidate/structure budget filled by repeated videos and counts hidden/offscreen exclusions', async ({
  page,
}) => {
  await page.context().route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<style>video{width:1px;height:1px}textarea{display:block;width:200px;height:30px}</style>${'<video></video>'.repeat(1500)}<textarea aria-label="Prompt">PRIVATE</textarea><button aria-label="Generate" hidden></button><button style="position:absolute;top:100000px" aria-label="Generate"></button><div role="button" contenteditable="true" style="width:100px;height:20px">PRIVATE EDITOR</div>`,
    }),
  )
  await page.goto(url)
  const report = flowDiagnosticSchema.parse(await run(page, { action: 'scan' }))
  expect(report.controls[0]).toMatchObject({ kind: 'prompt', controlType: 'textarea' })
  expect(report.truncated).toBe(true)
  expect(report.scannedElements).toBeLessThanOrEqual(1000)
  expect(report.traversedElements).toBeLessThanOrEqual(1000)
  expect(report.excluded.hidden).toBeGreaterThan(0)
  expect(report.excluded.offscreen).toBe(1)
  expect(report.controls.filter((c) => c.controlType === 'video')).toHaveLength(4)
  expect(JSON.stringify(report)).not.toContain('PRIVATE')
})

test('picker shield covers native modal/popover controls before the identification click can reach their activation handlers', async ({
  page,
}) => {
  await page.context().route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<dialog><button style="width:250px;height:80px" aria-label="Generate" onpointerdown="window.activations++" onclick="window.activations++">Generate</button></dialog><div popover="manual"><button style="width:250px;height:80px" aria-label="Generate" onpointerdown="window.activations++" onclick="window.activations++">Generate</button></div><script>window.activations=0;document.querySelector('dialog').showModal()</script>`,
    }),
  )
  await page.goto(url)
  for (const target of [
    'dialog button',
    '[popover="manual"]:not([data-content-studio-picker]) button',
  ]) {
    const box = (await page.locator(target).boundingBox())!
    const pending = run(page, { action: 'pick', nonce, category: 'generate' })
    await expect(page.locator('[data-content-studio-picker]')).toBeVisible()
    await page.mouse.click(box.x + 30, box.y + 30)
    expect(flowPickerSchema.parse(await pending).evidence?.kind).toBe('generate')
    expect(await page.evaluate('window.activations')).toBe(0)
    await expect(page.locator('[data-content-studio-picker]')).toHaveCount(0)
    await page.evaluate(() => {
      document.querySelector('dialog')!.close()
      document.querySelector<HTMLElement>('div[popover]')!.showPopover()
    })
  }
})

test('common localized placeholders, labelled-by references and associated labels canonicalize without exporting their text', async ({
  page,
}) => {
  await page
    .context()
    .route('**/*', (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: '<textarea placeholder="Vad vill du skapa?"></textarea><textarea placeholder="What do you want to create?"></textarea><label for="private-editor">Ange en prompt</label><textarea id="private-editor"></textarea><span id="private-model-label">Välj modell</span><button aria-labelledby="private-model-label"></button><button aria-label="Outputs per prompt"></button><button aria-label="Helt okänd privat etikett"></button>',
      }),
    )
  await page.goto(url)
  const report = flowDiagnosticSchema.parse(await run(page, { action: 'scan' }))
  expect(report.controls.filter((c) => c.kind === 'prompt')).toHaveLength(3)
  expect(report.controls).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ kind: 'model', labelSource: 'aria-labelledby' }),
      expect.objectContaining({ kind: 'prompt', labelSource: 'label' }),
      expect.objectContaining({ kind: 'output-count' }),
      expect.objectContaining({ kind: 'unknown', label: 'Unknown' }),
    ]),
  )
  const serialized = JSON.stringify(report)
  for (const text of ['Vad vill', 'What do', 'Ange en', 'Välj', 'private-', 'Helt okänd'])
    expect(serialized).not.toContain(text)
})
