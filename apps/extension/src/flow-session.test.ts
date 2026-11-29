import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { FlowDiagnostics } from './flow-session'
import { collectFlowDiagnostic } from './flow-diagnostic'
const report = {
  version: 2,
  origin: 'https://flow.google.com',
  createdAt: '2026-11-29T12:00:00.000Z',
  interfaceVerified: false,
  settingsVerified: false,
  generationObserved: false,
  scannedElements: 2,
  traversedElements: 3,
  limitsReached: [],
  unmatched: {
    textarea: 0,
    contenteditable: 0,
    'input-text': 0,
    'input-number': 0,
    select: 0,
    button: 0,
    anchor: 0,
    video: 0,
    frame: 0,
    'custom-control': 0,
  },
  excluded: { hidden: 0, offscreen: 0, sensitive: 0 },
  boundaries: {
    openShadowRoots: 0,
    sameOriginFrames: 0,
    inaccessibleFrames: 0,
    unsupportedFrames: 0,
  },
  visibleVideos: 0,
  truncated: false,
  controls: [],
}
const tab = { id: 7, url: 'https://flow.google.com/project/private-id' }
const query = vi.fn(),
  executeScript = vi.fn()
beforeEach(() => {
  query.mockReset().mockResolvedValue([tab])
  executeScript.mockReset().mockResolvedValue([{ frameId: 0, result: report }])
  vi.stubGlobal('chrome', {
    tabs: { query },
    scripting: { executeScript },
    windows: { getCurrent: vi.fn().mockResolvedValue({ id: 3 }) },
    permissions: { contains: vi.fn().mockResolvedValue(false) },
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
describe('User-initiated Flow diagnostic boundary', () => {
  it('does not inject when disconnected while the tab lookup is pending', async () => {
    const diagnostics = new FlowDiagnostics()
    let finish: (value: unknown) => void = () => undefined
    query.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const pending = diagnostics.inspect()
    await vi.waitFor(() => expect(query).toHaveBeenCalledOnce())
    diagnostics.cancel()
    finish([tab])
    await expect(pending).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
    expect(executeScript).not.toHaveBeenCalled()
  })
  it('runs one read-only function in the main isolated frame; no credentials or production arguments cross into the page', async () => {
    expect(await new FlowDiagnostics().inspect()).toEqual(report)
    expect(executeScript).toHaveBeenCalledOnce()
    expect(executeScript).toHaveBeenCalledWith({
      target: { tabId: 7, frameIds: [0] },
      world: 'ISOLATED',
      func: collectFlowDiagnostic,
      args: [{ action: 'scan' }],
    })
    expect(fetch).not.toHaveBeenCalled()
  })
  it.each([
    'https://flow.google.com.evil.test/',
    'http://flow.google.com/',
    'https://flow.google.com@evil.test/',
    'https://labs.google/fx/tools/image-fx',
    'https://evil.test',
  ])('never injects on unsupported URL %s', async (url) => {
    query.mockResolvedValue([{ id: 7, url }])
    await expect(new FlowDiagnostics().inspect()).rejects.toMatchObject({
      code: 'UNSUPPORTED_ORIGIN',
    })
    expect(executeScript).not.toHaveBeenCalled()
  })
  it('drops results when disconnected, cancelled, navigated or switched to another tab', async () => {
    const diagnostics = new FlowDiagnostics()
    let finish: (value: unknown) => void = () => undefined
    executeScript.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const pending = diagnostics.inspect()
    await vi.waitFor(() => expect(executeScript).toHaveBeenCalledOnce())
    diagnostics.cancel()
    finish([{ frameId: 0, result: report }])
    await expect(pending).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
    query
      .mockResolvedValueOnce([tab])
      .mockResolvedValueOnce([{ ...tab, url: 'https://flow.google.com/other-project' }])
    await expect(diagnostics.inspect()).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
    query.mockResolvedValueOnce([tab]).mockResolvedValueOnce([{ ...tab, id: 8 }])
    await expect(diagnostics.inspect()).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
  })
  it('rejects unsafe reports, frames, raw labels and claimed live verification', async () => {
    for (const result of [
      { ...report, interfaceVerified: true },
      { ...report, pageText: 'private account' },
      { ...report, origin: 'https://evil.test' },
      { ...report, origin: 'https://labs.google' },
      { ...report, controls: [{ label: 'owner@example.test' }] },
    ]) {
      executeScript.mockResolvedValueOnce([{ frameId: 0, result }])
      await expect(new FlowDiagnostics().inspect()).rejects.toMatchObject({
        code: 'SCHEMA_VALIDATION',
      })
    }
    executeScript.mockResolvedValueOnce([{ frameId: 1, result: report }])
    await expect(new FlowDiagnostics().inspect()).rejects.toMatchObject({
      code: 'SCHEMA_VALIDATION',
    })
  })
  it('expires a stuck inspection without retries or observation loops', async () => {
    vi.useFakeTimers()
    executeScript.mockImplementationOnce(() => new Promise(() => undefined))
    const pending = new FlowDiagnostics().inspect()
    const check = expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' })
    await vi.advanceTimersByTimeAsync(5001)
    await check
    expect(executeScript).toHaveBeenCalledOnce()
  })
})

const selection = {
  version: 2,
  origin: report.origin,
  createdAt: report.createdAt,
  interfaceVerified: false,
  settingsVerified: false,
  generationObserved: false,
  category: 'prompt',
  status: 'cancelled',
  boundary: 'none',
  evidence: null,
  ancestors: [],
}
describe('Explicit Flow picker lifecycle boundary', () => {
  it('sends only a fixed category and random nonce through the isolated main-frame function', async () => {
    executeScript.mockResolvedValueOnce([{ frameId: 0, result: selection }])
    expect(await new FlowDiagnostics().identify('prompt')).toEqual(selection)
    expect(executeScript).toHaveBeenCalledOnce()
    expect(executeScript).toHaveBeenCalledWith({
      target: { tabId: 7, frameIds: [0] },
      world: 'ISOLATED',
      func: collectFlowDiagnostic,
      args: [
        { action: 'pick', category: 'prompt', nonce: expect.stringMatching(/^[a-f0-9]{32}$/) },
      ],
    })
    expect(fetch).not.toHaveBeenCalled()
  })
  it('does not inject without access or with an unsupported origin/category', async () => {
    query.mockResolvedValueOnce([{ id: 7 }])
    await expect(new FlowDiagnostics().identify('prompt')).rejects.toMatchObject({
      code: 'MISSING_PERMISSION',
    })
    query.mockResolvedValueOnce([{ id: 7, url: 'https://evil.test' }])
    await expect(new FlowDiagnostics().identify('prompt')).rejects.toMatchObject({
      code: 'UNSUPPORTED_ORIGIN',
    })
    await expect(new FlowDiagnostics().identify('arbitrary' as 'prompt')).rejects.toMatchObject({
      code: 'SCHEMA_VALIDATION',
    })
    expect(executeScript).not.toHaveBeenCalled()
  })
  it('cancels only its matching nonce and ignores late results after disconnect/permission/context cancellation', async () => {
    const diagnostics = new FlowDiagnostics()
    let finish: (value: unknown) => void = () => undefined
    executeScript.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const pending = diagnostics.identify('prompt')
    const check = expect(pending).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
    await vi.waitFor(() => expect(executeScript).toHaveBeenCalledOnce())
    const [{ args }] = executeScript.mock.calls[0]!
    diagnostics.cancel()
    expect(executeScript.mock.calls[1]?.[0]).toEqual({
      target: { tabId: 7, frameIds: [0] },
      world: 'ISOLATED',
      func: collectFlowDiagnostic,
      args: [{ action: 'cancel', nonce: args[0].nonce }],
    })
    finish([{ frameId: 0, result: selection }])
    await check
  })
  it('does not let a late cancelled picker cancel a newer identification', async () => {
    const diagnostics = new FlowDiagnostics()
    let finishFirst: (value: unknown) => void = () => undefined
    let finishSecond: (value: unknown) => void = () => undefined
    executeScript
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishFirst = resolve
          }),
      )
      .mockResolvedValueOnce([{ frameId: 0, result: { cancelled: true } }])
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishSecond = resolve
          }),
      )
    const first = diagnostics.identify('prompt')
    const rejected = expect(first).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
    await vi.waitFor(() => expect(executeScript).toHaveBeenCalledOnce())
    const second = diagnostics.identify('prompt')
    await vi.waitFor(() => expect(executeScript).toHaveBeenCalledTimes(3))
    finishFirst([{ frameId: 0, result: selection }])
    await rejected
    expect(executeScript).toHaveBeenCalledTimes(3)
    finishSecond([{ frameId: 0, result: selection }])
    expect(await second).toEqual(selection)
  })
  it('rejects category mismatches and raw structural fields and cancels the pending picker', async () => {
    for (const result of [
      { ...selection, category: 'generate' },
      { ...selection, ancestors: [{ tag: 'private-id' }] },
      { ...selection, html: 'PRIVATE' },
    ]) {
      executeScript
        .mockResolvedValueOnce([{ frameId: 0, result }])
        .mockResolvedValueOnce([{ frameId: 0, result: { cancelled: true } }])
      await expect(new FlowDiagnostics().identify('prompt')).rejects.toMatchObject({
        code: 'SCHEMA_VALIDATION',
      })
    }
    expect(executeScript).toHaveBeenCalledTimes(6)
  })
  it('bounds a stalled picker to 31 seconds and sends cleanup without retrying selection', async () => {
    vi.useFakeTimers()
    executeScript.mockImplementationOnce(() => new Promise(() => undefined))
    const pending = new FlowDiagnostics().identify('prompt')
    const check = expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' })
    await vi.advanceTimersByTimeAsync(31001)
    await check
    expect(executeScript).toHaveBeenCalledTimes(2)
    expect(executeScript.mock.calls[1]?.[0].args[0].action).toBe('cancel')
  })
})
