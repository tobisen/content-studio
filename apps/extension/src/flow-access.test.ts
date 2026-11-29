import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  currentFlowTab,
  grantFlowAccess,
  flowHostPermission,
  safeFlowError,
  FlowAccessError,
} from './flow-access'
import { FlowDiagnostics } from './flow-session'
const query = vi.fn(),
  contains = vi.fn(),
  request = vi.fn(),
  getCurrent = vi.fn(),
  executeScript = vi.fn()
beforeEach(() => {
  query.mockReset().mockResolvedValue([{ id: 7, url: 'https://flow.google.com/offline-fixture' }])
  contains.mockReset().mockResolvedValue(false)
  request.mockReset().mockResolvedValue(true)
  getCurrent.mockReset().mockResolvedValue({ id: 3 })
  executeScript.mockReset()
  vi.stubGlobal('chrome', {
    tabs: { query },
    windows: { getCurrent },
    permissions: { contains, request },
    scripting: { executeScript },
  })
})
describe('Flow access and sanitized errors', () => {
  it('looks up the active tab in the panel window without tabs permission or cached tab identities', async () => {
    expect((await currentFlowTab()).id).toBe(7)
    expect(query).toHaveBeenCalledWith({ active: true, windowId: 3 })
    expect(request).not.toHaveBeenCalled()
  })
  it('distinguishes no permission, URL withheld despite saved permission, missing tab/window and unsupported origin', async () => {
    query.mockResolvedValue([{ id: 7 }])
    await expect(currentFlowTab()).rejects.toMatchObject({ code: 'MISSING_PERMISSION' })
    contains.mockResolvedValue(true)
    await expect(currentFlowTab()).rejects.toMatchObject({ code: 'URL_UNAVAILABLE' })
    query.mockResolvedValue([])
    await expect(currentFlowTab()).rejects.toMatchObject({ code: 'TAB_UNAVAILABLE' })
    getCurrent.mockRejectedValue(Error('private Chrome details'))
    await expect(currentFlowTab()).rejects.toMatchObject({ code: 'TAB_UNAVAILABLE' })
    getCurrent.mockResolvedValue({ id: 3 })
    query.mockResolvedValue([{ id: 7, url: 'https://evil.test' }])
    await expect(currentFlowTab()).rejects.toMatchObject({ code: 'UNSUPPORTED_ORIGIN' })
    expect(executeScript).not.toHaveBeenCalled()
    expect(request).not.toHaveBeenCalled()
  })
  it('requests only the declared Flow host directly from the gesture; denial and failed prompts stay separate', async () => {
    const pending = grantFlowAccess()
    expect(request).toHaveBeenCalledWith({ origins: [flowHostPermission] })
    expect(query).not.toHaveBeenCalled()
    await pending
    request.mockResolvedValueOnce(false)
    await expect(grantFlowAccess()).rejects.toMatchObject({ code: 'PERMISSION_DENIED' })
    request.mockRejectedValueOnce(Error('private request URL/token'))
    await expect(grantFlowAccess()).rejects.toMatchObject({ code: 'PERMISSION_REQUEST_FAILED' })
  })
  it('sanitizes script failures and validation errors without copying native error messages', async () => {
    executeScript.mockRejectedValueOnce(Error('private page URL and account details'))
    const result = await new FlowDiagnostics()
      .inspect()
      .catch((cause: unknown) => safeFlowError(cause))
    expect(result).toContain('INJECTION_FAILED:')
    expect(result).not.toContain('private')
    expect(safeFlowError(Error('account=secret'))).not.toContain('secret')
    for (const code of [
      'MISSING_PERMISSION',
      'URL_UNAVAILABLE',
      'UNSUPPORTED_ORIGIN',
      'INJECTION_FAILED',
      'TIMEOUT',
      'SCHEMA_VALIDATION',
    ] as const)
      expect(safeFlowError(new FlowAccessError(code))).toContain(code + ':')
  })
})
