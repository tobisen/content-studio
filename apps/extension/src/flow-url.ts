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
