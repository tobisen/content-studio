import { currentFlowTab, safeFlowError } from './flow-access'
export { isFlowUrl, flowUrl } from './flow-url'
export async function inspectFlowTab() {
  try {
    await currentFlowTab()
    return 'Google Flow tab detected. Prompt input, settings, progress and generated media are unverified. Copy the prompt and paste it in Flow.'
  } catch (cause) {
    return safeFlowError(cause)
  }
}
