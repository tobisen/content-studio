import { isFlowUrl } from './flow'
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
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (epoch !== this.epoch)
      throw Error('Tab or scene changed. Diagnostic cancelled before injection.')
    if (tab?.id === undefined || !isFlowUrl(tab.url))
      throw Error(
        'Unsupported Flow tab. Open Flow and click the Companion toolbar icon there, then run diagnostics.',
      )
    this.inspectedTab = tab.id
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const results = await Promise.race([
        chrome.scripting.executeScript({
          target: { tabId: tab.id, frameIds: [0] },
          world: 'ISOLATED',
          func: collectFlowDiagnostic,
        }),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => reject(Error('Diagnostic expired. No retry was made.')), 5000)
        }),
      ])
      const [current] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (epoch !== this.epoch || current?.id !== tab.id || current.url !== tab.url)
        throw Error('Tab or scene changed. Discarded the diagnostic result.')
      if (results.length !== 1 || results[0]?.frameId !== 0)
        throw Error('Unsupported diagnostic frame.')
      const report = flowDiagnosticSchema.parse(results[0].result)
      if (report.origin !== new URL(tab.url!).origin) throw Error('Diagnostic origin changed.')
      return report
    } finally {
      clearTimeout(timer)
    }
  }
}
