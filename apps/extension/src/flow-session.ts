import { currentFlowTab, FlowAccessError } from './flow-access'
import { flowDiagnosticSchema, flowPickerSchema, controlCategorySchema } from './flow-diagnostic'
import { runFlowPageTask } from './flow-page'
import type {
  ControlCategory,
  FlowDiagnostic,
  FlowPickerResult,
  FlowPageRequest,
} from './flow-diagnostic'

export class FlowDiagnostics {
  private epoch = 0
  private inspectedTab: number | null = null
  private picker: { tabId: number; nonce: string } | null = null
  get tabId() {
    return this.inspectedTab
  }
  cancel() {
    this.epoch++
    this.inspectedTab = null
    const picker = this.picker
    this.picker = null
    if (picker)
      void chrome.scripting
        .executeScript({
          target: { tabId: picker.tabId, frameIds: [0] },
          world: 'ISOLATED',
          func: runFlowPageTask,
          args: [{ action: 'cancel', nonce: picker.nonce }],
        })
        .catch(() => undefined)
  }
  private async execute(request: FlowPageRequest, timeoutMs: number) {
    this.cancel()
    const epoch = this.epoch,
      tab = await currentFlowTab()
    if (epoch !== this.epoch) throw new FlowAccessError('CONTEXT_CHANGED')
    this.inspectedTab = tab.id
    if (request.action === 'pick') this.picker = { tabId: tab.id, nonce: request.nonce }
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
            throw new FlowAccessError(epoch === this.epoch ? 'INJECTION_FAILED' : 'CONTEXT_CHANGED')
          }),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            const current = epoch === this.epoch
            if (current) this.cancel()
            reject(new FlowAccessError(current ? 'TIMEOUT' : 'CONTEXT_CHANGED'))
          }, timeoutMs)
        }),
      ])
      if (epoch !== this.epoch) throw new FlowAccessError('CONTEXT_CHANGED')
      const current = await currentFlowTab()
      if (epoch !== this.epoch || current.id !== tab.id || current.url !== tab.url)
        throw new FlowAccessError('CONTEXT_CHANGED')
      if (results.length !== 1 || results[0]?.frameId !== 0)
        throw new FlowAccessError('SCHEMA_VALIDATION')
      const result =
        request.action === 'scan'
          ? flowDiagnosticSchema.safeParse(results[0].result)
          : flowPickerSchema.safeParse(results[0].result)
      if (
        !result.success ||
        result.data.origin !== new URL(tab.url).origin ||
        (request.action === 'pick' &&
          (!('category' in result.data) || result.data.category !== request.category))
      )
        throw new FlowAccessError('SCHEMA_VALIDATION')
      // Selected-page cleanup includes a short trailing-click shield; do not cancel that drain.
      if (request.action === 'pick') this.picker = null
      return result.data
    } catch (cause) {
      if (request.action === 'pick' && epoch === this.epoch) this.cancel()
      throw cause
    } finally {
      clearTimeout(timer)
    }
  }
  async inspect(): Promise<FlowDiagnostic> {
    return (await this.execute({ action: 'scan' }, 5000)) as FlowDiagnostic
  }
  async identify(value: ControlCategory): Promise<FlowPickerResult> {
    const parsed = controlCategorySchema.safeParse(value)
    if (!parsed.success) throw new FlowAccessError('SCHEMA_VALIDATION')
    const category = parsed.data
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('')
    return (await this.execute({ action: 'pick', category, nonce }, 31000)) as FlowPickerResult
  }
}
