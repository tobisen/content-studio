import { currentFlowTab, FlowAccessError } from './flow-access'
import { flowPromptTextSchema, flowPromptResultSchema } from './flow-prompt-contract'
import type { FlowPromptRequest, FlowPromptResult } from './flow-prompt-contract'
import { runFlowPageTask } from './flow-page'

export class FlowPromptSession {
  private epoch = 0
  private pending: { nonce: string; tabId: number; url: string; text: string } | null = null
  private inspectedTab: number | null = null
  get tabId() {
    return this.inspectedTab
  }
  get needsConfirmation() {
    return this.pending !== null
  }
  cancel() {
    this.epoch++
    this.inspectedTab = null
    const pending = this.pending
    this.pending = null
    if (pending)
      void chrome.scripting
        .executeScript({
          target: { tabId: pending.tabId, frameIds: [0] },
          world: 'ISOLATED',
          func: runFlowPageTask,
          args: [{ action: 'prompt-cancel', nonce: pending.nonce }],
        })
        .catch(() => undefined)
  }
  private async tab(epoch: number) {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        currentFlowTab(),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            const current = epoch === this.epoch
            if (current) this.cancel()
            reject(new FlowAccessError(current ? 'TIMEOUT' : 'CONTEXT_CHANGED'))
          }, 2000)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  private async execute(
    request: FlowPromptRequest,
    epoch: number,
    tab: { id: number; url: string },
  ): Promise<FlowPromptResult> {
    if (epoch !== this.epoch) throw new FlowAccessError('CONTEXT_CHANGED')
    this.inspectedTab = tab.id
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const results = await Promise.race([
        chrome.scripting
          .executeScript({
            target: { tabId: tab.id, frameIds: [0] },
            world: 'ISOLATED',
            func: runFlowPageTask,
            args: [request],
          })
          .catch(() => {
            throw new FlowAccessError('INJECTION_FAILED')
          }),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            if (epoch === this.epoch) this.cancel()
            reject(new FlowAccessError('TIMEOUT'))
          }, 4000)
        }),
      ])
      if (epoch !== this.epoch) throw new FlowAccessError('CONTEXT_CHANGED')
      const current = await this.tab(epoch)
      if (epoch !== this.epoch || current.id !== tab.id || current.url !== tab.url)
        throw new FlowAccessError('CONTEXT_CHANGED')
      if (results.length !== 1 || results[0]?.frameId !== 0)
        throw new FlowAccessError('SCHEMA_VALIDATION')
      const parsed = flowPromptResultSchema.safeParse(results[0].result)
      if (!parsed.success || parsed.data.origin !== new URL(tab.url).origin)
        throw new FlowAccessError('SCHEMA_VALIDATION')
      if (parsed.data.status !== 'confirmation-required') this.pending = null
      return parsed.data
    } catch (cause) {
      if (epoch === this.epoch) this.cancel()
      throw cause
    } finally {
      clearTimeout(timer)
    }
  }
  async check() {
    this.cancel()
    const epoch = this.epoch,
      tab = await this.tab(epoch)
    return this.execute({ action: 'prompt-check' }, epoch, tab)
  }
  async insert(value: string) {
    return this.start(value, false)
  }
  async verify(value: string) {
    return this.start(value, true)
  }
  private async start(value: string, verify: boolean) {
    this.cancel()
    const text = flowPromptTextSchema.safeParse(value)
    if (!text.success) throw new FlowAccessError('SCHEMA_VALIDATION')
    const epoch = this.epoch,
      tab = await this.tab(epoch)
    if (epoch !== this.epoch) throw new FlowAccessError('CONTEXT_CHANGED')
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('')
    this.pending = { nonce, tabId: tab.id, url: tab.url, text: text.data }
    if (verify)
      return this.execute(
        { action: 'prompt-verify', nonce, text: text.data, deadline: Date.now() + 3500 },
        epoch,
        tab,
      )
    return this.execute(
      {
        action: 'prompt-insert',
        nonce,
        text: text.data,
        replace: false,
        deadline: Date.now() + 3500,
      },
      epoch,
      tab,
    )
  }
  async confirmReplacement() {
    const pending = this.pending,
      epoch = this.epoch
    if (!pending) throw new FlowAccessError('CONTEXT_CHANGED')
    const tab = await this.tab(epoch)
    if (epoch !== this.epoch || tab.id !== pending.tabId || tab.url !== pending.url) {
      this.cancel()
      throw new FlowAccessError('CONTEXT_CHANGED')
    }
    return this.execute(
      {
        action: 'prompt-insert',
        nonce: pending.nonce,
        text: pending.text,
        replace: true,
        deadline: Date.now() + 3500,
      },
      epoch,
      tab,
    )
  }
}
