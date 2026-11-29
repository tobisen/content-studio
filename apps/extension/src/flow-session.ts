import { currentFlowTab, FlowAccessError } from './flow-access'
import { collectFlowDiagnostic, flowDiagnosticSchema } from './flow-diagnostic'
import type { FlowDiagnostic } from './flow-diagnostic'

export class FlowDiagnostics {
  private epoch = 0
  private inspectedTab: number | null = null
  get tabId() {
    return this.inspectedTab
  }
  cancel() {
    this.epoch++
    this.inspectedTab = null
  }
  async inspect(): Promise<FlowDiagnostic> {
    const epoch = ++this.epoch
    const tab = await currentFlowTab()
    if (epoch !== this.epoch) throw new FlowAccessError('CONTEXT_CHANGED')
    this.inspectedTab = tab.id
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const results = await Promise.race([
        chrome.scripting
          .executeScript({
            target: { tabId: tab.id, frameIds: [0] },
            world: 'ISOLATED',
            func: collectFlowDiagnostic,
          })
          .catch(() => {
            throw new FlowAccessError('INJECTION_FAILED')
          }),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => reject(new FlowAccessError('TIMEOUT')), 5000)
        }),
      ])
      if (epoch !== this.epoch) throw new FlowAccessError('CONTEXT_CHANGED')
      const current = await currentFlowTab()
      if (epoch !== this.epoch || current?.id !== tab.id || current.url !== tab.url)
        throw new FlowAccessError('CONTEXT_CHANGED')
      if (results.length !== 1 || results[0]?.frameId !== 0)
        throw new FlowAccessError('SCHEMA_VALIDATION')
      const report = flowDiagnosticSchema.safeParse(results[0].result)
      if (!report.success || report.data.origin !== new URL(tab.url).origin)
        throw new FlowAccessError('SCHEMA_VALIDATION')
      return report.data
    } finally {
      clearTimeout(timer)
    }
  }
}
