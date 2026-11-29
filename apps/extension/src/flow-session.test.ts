import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { FlowDiagnostics } from './flow-session'
import { collectFlowDiagnostic } from './flow-diagnostic'
const report = {
  version: 1,
  origin: 'https://flow.google.com',
  createdAt: '2026-11-29T12:00:00.000Z',
  interfaceVerified: false,
  settingsVerified: false,
  generationObserved: false,
  scannedElements: 2,
  truncated: false,
  controls: [],
}
const tab = { id: 7, url: 'https://flow.google.com/project/private-id' }
const query = vi.fn(),
  executeScript = vi.fn()
beforeEach(() => {
  query.mockReset().mockResolvedValue([tab])
  executeScript.mockReset().mockResolvedValue([{ frameId: 0, result: report }])
  vi.stubGlobal('chrome', { tabs: { query }, scripting: { executeScript } })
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
    diagnostics.cancel()
    finish([tab])
    await expect(pending).rejects.toThrow('cancelled before injection')
    expect(executeScript).not.toHaveBeenCalled()
  })
  it('runs one read-only function in the main isolated frame; no credentials or production arguments cross into the page', async () => {
    expect(await new FlowDiagnostics().inspect()).toEqual(report)
    expect(executeScript).toHaveBeenCalledOnce()
    expect(executeScript).toHaveBeenCalledWith({
      target: { tabId: 7, frameIds: [0] },
      world: 'ISOLATED',
      func: collectFlowDiagnostic,
    })
    expect(fetch).not.toHaveBeenCalled()
  })
  it.each([
    'https://flow.google.com.evil.test/',
    'http://flow.google.com/',
    'https://flow.google.com@evil.test/',
    'https://labs.google/fx/tools/image-fx',
    'https://evil.test',
    undefined,
  ])('never injects on unsupported URL %s', async (url) => {
    query.mockResolvedValue([{ id: 7, url }])
    await expect(new FlowDiagnostics().inspect()).rejects.toThrow('Unsupported Flow tab')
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
    await expect(pending).rejects.toThrow('changed')
    query
      .mockResolvedValueOnce([tab])
      .mockResolvedValueOnce([{ ...tab, url: 'https://flow.google.com/other-project' }])
    await expect(diagnostics.inspect()).rejects.toThrow('changed')
    query.mockResolvedValueOnce([tab]).mockResolvedValueOnce([{ ...tab, id: 8 }])
    await expect(diagnostics.inspect()).rejects.toThrow('changed')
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
      await expect(new FlowDiagnostics().inspect()).rejects.toThrow()
    }
    executeScript.mockResolvedValueOnce([{ frameId: 1, result: report }])
    await expect(new FlowDiagnostics().inspect()).rejects.toThrow('frame')
  })
  it('expires a stuck inspection without retries or observation loops', async () => {
    vi.useFakeTimers()
    executeScript.mockImplementationOnce(() => new Promise(() => undefined))
    const pending = new FlowDiagnostics().inspect()
    const check = expect(pending).rejects.toThrow('expired')
    await vi.advanceTimersByTimeAsync(5001)
    await check
    expect(executeScript).toHaveBeenCalledOnce()
  })
})
