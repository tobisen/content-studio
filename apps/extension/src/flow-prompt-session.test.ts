import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FlowPromptSession } from './flow-prompt-session'
import { runFlowPageTask } from './flow-page'
import {
  flowPromptResultSchema,
  flowPromptTextSchema,
  promptVerificationExportSchema,
} from './flow-prompt-contract'
import { safeFlowError } from './flow-access'
const measure = { characters: 6, lines: 1, nonBreakingSpaces: 0, invisibleCharacters: 0 }
const notChecked = { outcome: 'not-checked', expected: null, observations: [] }
const verification = {
  outcome: 'exact',
  expected: measure,
  observations: ['immediate', 'after-ui-update', 'settled-250', 'settled-1000'].map((phase) => ({
    phase,
    match: 'exact',
    categories: [],
    textContent: measure,
    innerText: measure,
    logicalText: measure,
    structure: {
      elements: 2,
      textNodes: 1,
      breaks: 0,
      paragraphs: 0,
      blocks: 1,
      spans: 1,
      emptyBlocks: 0,
      hiddenTextNodes: 0,
      nonEditableIslands: 0,
      unsupportedNodes: 0,
      preservingWhitespaceNodes: 1,
      rootWhiteSpace: 'pre-wrap',
      nodeReplaced: false,
      focused: false,
      limitReached: false,
    },
  })),
}
const result = {
  version: 2,
  origin: 'https://flow.google.com',
  status: 'inserted',
  candidates: 1,
  eligibleEditors: 1,
  otherEditors: 0,
  existingContent: false,
  immediateMatch: true,
  persistedMatch: true,
  submissionPerformed: false,
  verification,
}
const confirmation = {
  ...result,
  status: 'confirmation-required',
  verification: notChecked,
  existingContent: true,
  immediateMatch: false,
  persistedMatch: false,
}
const tab = { id: 7, url: 'https://flow.google.com/private-project?token=PRIVATE' }
const query = vi.fn(),
  executeScript = vi.fn()
beforeEach(() => {
  query.mockReset().mockResolvedValue([tab])
  executeScript.mockReset().mockResolvedValue([{ frameId: 0, result }])
  vi.stubGlobal('chrome', {
    tabs: { query },
    windows: { getCurrent: vi.fn().mockResolvedValue({ id: 2 }) },
    permissions: { contains: vi.fn().mockResolvedValue(false) },
    scripting: { executeScript },
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
describe('Explicit prompt insertion boundary', () => {
  it('injects one fixed operation in the isolated main frame with scene text but no backend/production identity arguments', async () => {
    expect(await new FlowPromptSession().insert('Selected scene\nSecond line')).toEqual(result)
    expect(executeScript).toHaveBeenCalledWith({
      target: { tabId: 7, frameIds: [0] },
      world: 'ISOLATED',
      func: runFlowPageTask,
      args: [
        {
          action: 'prompt-insert',
          nonce: expect.stringMatching(/^[a-f0-9]{32}$/),
          text: 'Selected scene\nSecond line',
          replace: false,
          deadline: expect.any(Number),
        },
      ],
    })
    expect(executeScript).toHaveBeenCalledOnce()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('only an explicit follow-up can replace content, with the same nonce/text/tab', async () => {
    const session = new FlowPromptSession()
    await expect(session.confirmReplacement()).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
    expect(executeScript).not.toHaveBeenCalled()
    executeScript.mockResolvedValueOnce([{ frameId: 0, result: confirmation }])
    expect((await session.insert('Intended')).status).toBe('confirmation-required')
    const first = executeScript.mock.calls[0]![0].args[0]
    expect(await session.confirmReplacement()).toEqual(result)
    expect(executeScript.mock.calls[1]![0].args[0]).toMatchObject({
      nonce: first.nonce,
      text: 'Intended',
      replace: true,
    })
    expect(session.needsConfirmation).toBe(false)
  })
  it('does not inject without permission, on unsupported origin or with invalid input', async () => {
    query.mockResolvedValueOnce([{ id: 7 }])
    await expect(new FlowPromptSession().insert('Prompt')).rejects.toMatchObject({
      code: 'MISSING_PERMISSION',
    })
    query.mockResolvedValueOnce([{ id: 7, url: 'https://flow.google.com.evil.test' }])
    await expect(new FlowPromptSession().insert('Prompt')).rejects.toMatchObject({
      code: 'UNSUPPORTED_ORIGIN',
    })
    for (const text of ['', '  ', 'x'.repeat(24001), 'PRIVATE\0'])
      await expect(new FlowPromptSession().insert(text)).rejects.toMatchObject({
        code: 'SCHEMA_VALIDATION',
      })
    expect(executeScript).not.toHaveBeenCalled()
  })
  it('cancels pending tab lookup before any write can be injected', async () => {
    let finish: (value: unknown) => void = () => undefined
    query.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const session = new FlowPromptSession(),
      pending = session.insert('Prompt')
    const check = expect(pending).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
    await vi.waitFor(() => expect(query).toHaveBeenCalledOnce())
    session.cancel()
    finish([tab])
    await check
    expect(executeScript).not.toHaveBeenCalled()
  })
  it('cleans only its nonce, rejects late results and never sends replacement on changed tab', async () => {
    const session = new FlowPromptSession()
    executeScript.mockResolvedValueOnce([{ frameId: 0, result: confirmation }])
    await session.insert('Prompt')
    const nonce = executeScript.mock.calls[0]![0].args[0].nonce
    query.mockResolvedValueOnce([{ ...tab, id: 8 }])
    await expect(session.confirmReplacement()).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
    expect(executeScript.mock.calls[1]![0].args).toEqual([{ action: 'prompt-cancel', nonce }])
    expect(executeScript).toHaveBeenCalledTimes(2)
  })
  it('rejects raw page fields, missing persistence, frame/origin mismatch and sanitized Chrome failures', async () => {
    for (const value of [
      { ...result, rawText: 'SECRET' },
      { ...result, persistedMatch: false },
      { ...result, origin: 'https://labs.google' },
    ]) {
      executeScript
        .mockResolvedValueOnce([{ frameId: 0, result: value }])
        .mockResolvedValueOnce([{ frameId: 0, result: { cancelled: true } }])
      await expect(new FlowPromptSession().insert('Prompt')).rejects.toMatchObject({
        code: 'SCHEMA_VALIDATION',
      })
    }
    executeScript.mockResolvedValueOnce([{ frameId: 1, result }]).mockResolvedValueOnce([])
    await expect(new FlowPromptSession().insert('Prompt')).rejects.toMatchObject({
      code: 'SCHEMA_VALIDATION',
    })
    executeScript.mockRejectedValueOnce(Error('SECRET private URL token')).mockResolvedValueOnce([])
    const failure = await new FlowPromptSession().insert('Prompt').catch((cause) => cause)
    expect(safeFlowError(failure)).toContain('INJECTION_FAILED')
    expect(safeFlowError(failure)).not.toContain('SECRET')
  })
  it('discards an in-flight success after session cancellation and sends only nonce cleanup', async () => {
    let finish: (value: unknown) => void = () => undefined
    executeScript.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const session = new FlowPromptSession(),
      pending = session.insert('Prompt')
    const rejected = expect(pending).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' })
    await vi.waitFor(() => expect(executeScript).toHaveBeenCalledOnce())
    const nonce = executeScript.mock.calls[0]![0].args[0].nonce
    session.cancel()
    expect(executeScript.mock.calls[1]![0].args).toEqual([{ action: 'prompt-cancel', nonce }])
    finish([{ frameId: 0, result }])
    await rejected
    expect(executeScript).toHaveBeenCalledTimes(2)
  })
  it('bounds a stuck script and sends cancellation without a retry', async () => {
    vi.useFakeTimers()
    executeScript.mockImplementationOnce(() => new Promise(() => undefined))
    const pending = new FlowPromptSession().insert('Prompt'),
      check = expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' })
    await vi.advanceTimersByTimeAsync(4001)
    await check
    expect(executeScript).toHaveBeenCalledTimes(2)
    expect(executeScript.mock.calls[1]![0].args[0].action).toBe('prompt-cancel')
  })
  it('bounds a stuck preflight tab query without ever injecting', async () => {
    vi.useFakeTimers()
    query.mockImplementationOnce(() => new Promise(() => undefined))
    const pending = new FlowPromptSession().insert('Prompt'),
      check = expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' })
    await vi.advanceTimersByTimeAsync(2001)
    await check
    expect(executeScript).not.toHaveBeenCalled()
  })
  it('re-verifies only through the fixed read-only operation', async () => {
    executeScript.mockResolvedValueOnce([{ frameId: 0, result: { ...result, status: 'verified' } }])
    expect((await new FlowPromptSession().verify('Expected')).status).toBe('verified')
    expect(executeScript.mock.calls[0]![0].args[0]).toMatchObject({
      action: 'prompt-verify',
      text: 'Expected',
    })
    expect(executeScript.mock.calls[0]![0].args[0]).not.toHaveProperty('replace')
  })
  it('keeps the prompt-only read-only check free of text/credentials', async () => {
    executeScript.mockResolvedValueOnce([
      {
        frameId: 0,
        result: {
          ...result,
          status: 'ready',
          immediateMatch: false,
          persistedMatch: false,
          verification: notChecked,
        },
      },
    ])
    expect((await new FlowPromptSession().check()).status).toBe('ready')
    expect(executeScript.mock.calls[0]![0].args).toEqual([{ action: 'prompt-check' }])
    expect(flowPromptResultSchema.safeParse({ ...result, text: 'PRIVATE' }).success).toBe(false)
    expect(flowPromptTextSchema.safeParse('Line 1\n\nLine 2').success).toBe(true)
  })
  it('only exports closed structural/count diagnostics and rejects legacy or dishonest success reports', () => {
    const safe = promptVerificationExportSchema.parse({ version: 1, verification })
    expect(JSON.stringify(safe)).not.toContain('Prompt contents')
    for (const changed of [
      { ...result, version: 1 },
      {
        ...result,
        verification: { ...verification, observations: verification.observations.slice(0, 1) },
      },
      { ...result, verification: { ...verification, rawText: 'PRIVATE PROMPT' } },
      {
        ...result,
        verification: {
          ...verification,
          observations: [
            { ...verification.observations[0], textContent: { ...measure, value: 'PRIVATE' } },
            ...verification.observations.slice(1),
          ],
        },
      },
      {
        ...result,
        verification: {
          ...verification,
          observations: [
            { ...verification.observations[0], categories: ['content-loss'] },
            ...verification.observations.slice(1),
          ],
        },
      },
      {
        ...result,
        verification: {
          ...verification,
          observations: [
            {
              ...verification.observations[0],
              structure: { ...verification.observations[0]!.structure, hiddenTextNodes: 1 },
            },
            ...verification.observations.slice(1),
          ],
        },
      },
      {
        ...result,
        verification: {
          ...verification,
          observations: [
            { ...verification.observations[0], logicalText: { ...measure, characters: 5 } },
            ...verification.observations.slice(1),
          ],
        },
      },
    ])
      expect(flowPromptResultSchema.safeParse(changed).success).toBe(false)
    expect(
      promptVerificationExportSchema.safeParse({ version: 1, verification, scene: 'PRIVATE' })
        .success,
    ).toBe(false)
    expect(
      promptVerificationExportSchema.safeParse({
        version: 1,
        verification: { ...verification, expected: { ...measure, characters: 999999 } },
      }).success,
    ).toBe(false)
  })
})
