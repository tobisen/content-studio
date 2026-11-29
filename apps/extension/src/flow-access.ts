import { isFlowUrl } from './flow-url'

export const flowHostPermission = 'https://flow.google.com/*'
const messages = {
  MISSING_PERMISSION:
    'Flow page permission is missing. Activate the Flow tab, then use Grant Flow access, or invoke the Companion toolbar icon on that tab.',
  PERMISSION_DENIED:
    'Flow access was not granted. Copying prompts and importing local files remain available.',
  PERMISSION_REQUEST_FAILED:
    'Chrome could not complete the Flow permission request. Click Grant Flow access directly in the panel and check Chrome site-access settings.',
  TAB_UNAVAILABLE:
    'No active tab is available in this panel window. Activate the Flow project in the same Chrome window.',
  URL_UNAVAILABLE:
    'The active tab URL is unavailable. Activate flow.google.com in this window and check Chrome site-access settings; other sites are not requested.',
  UNSUPPORTED_ORIGIN:
    'The active tab is not a supported HTTPS Google Flow page. Activate the Flow project in this window.',
  INJECTION_FAILED:
    'Chrome could not inspect the Flow page. Check site access, reload the Flow tab and invoke the Companion toolbar icon. No automatic retry was made.',
  TIMEOUT: 'Flow inspection timed out. No result was accepted and no retry was made.',
  SCHEMA_VALIDATION:
    'The diagnostic response failed validation. It was discarded; no raw page data is displayed.',
  CONTEXT_CHANGED: 'The tab, page or scene changed. The diagnostic was cancelled or discarded.',
} as const
export type FlowErrorCode = keyof typeof messages
export class FlowAccessError extends Error {
  constructor(readonly code: FlowErrorCode) {
    super(messages[code])
  }
}
export function safeFlowError(cause: unknown) {
  return cause instanceof FlowAccessError
    ? `${cause.code}: ${cause.message}`
    : `INJECTION_FAILED: ${messages.INJECTION_FAILED}`
}
export async function currentFlowTab() {
  let tab: chrome.tabs.Tab | undefined
  try {
    const window = await chrome.windows.getCurrent()
    if (window.id === undefined) throw new FlowAccessError('TAB_UNAVAILABLE')
    const tabs = await chrome.tabs.query({ active: true, windowId: window.id })
    tab = tabs[0]
  } catch {
    throw new FlowAccessError('TAB_UNAVAILABLE')
  }
  if (tab?.id === undefined) throw new FlowAccessError('TAB_UNAVAILABLE')
  if (!tab.url) {
    const granted = await chrome.permissions
      .contains({ origins: [flowHostPermission] })
      .catch(() => false)
    throw new FlowAccessError(granted ? 'URL_UNAVAILABLE' : 'MISSING_PERMISSION')
  }
  if (!isFlowUrl(tab.url)) throw new FlowAccessError('UNSUPPORTED_ORIGIN')
  return tab as chrome.tabs.Tab & { id: number; url: string }
}
// Must run directly from the button gesture, before any asynchronous tab lookup.
export async function grantFlowAccess() {
  let granted: boolean
  try {
    granted = await chrome.permissions.request({ origins: [flowHostPermission] })
  } catch {
    throw new FlowAccessError('PERMISSION_REQUEST_FAILED')
  }
  if (!granted) throw new FlowAccessError('PERMISSION_DENIED')
}
