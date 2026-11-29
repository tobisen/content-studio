import { currentFlowTab, safeFlowError } from './flow-access'
export { isFlowUrl, flowUrl } from './flow-url'
export async function inspectFlowTab() {
  try {
    await currentFlowTab()
    return 'Google Flow tab detected. Use Check prompt editor or explicitly Insert prompt into Flow. Model/settings, generation and downloads remain manual.'
  } catch (cause) {
    return safeFlowError(cause)
  }
}
