export const flowUrl = 'https://flow.google.com/'
export function isFlowUrl(value: string | undefined) {
  if (!value) return false
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return false
    return (
      url.hostname === 'flow.google.com' ||
      (url.hostname === 'labs.google' &&
        /^\/fx\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?tools\/flow(?:\/|$)/i.test(url.pathname))
    )
  } catch {
    return false
  }
}
export async function inspectFlowTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.url)
    return 'Tab URL unavailable. Click the Companion toolbar icon on the Flow tab, then check again.'
  if (!isFlowUrl(tab.url)) return 'The active tab is not a supported Google Flow URL.'
  return 'Google Flow tab detected. Prompt input, settings, progress and generated media are unverified. Copy the prompt and paste it in Flow.'
}
