export function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export function savePreference(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* The workspace remains usable when browser storage is unavailable. */
  }
}
export function resolveTheme(saved: string | null, prefersDark: boolean): 'dark' | 'light' {
  return saved === 'dark' || saved === 'light' ? saved : prefersDark ? 'dark' : 'light'
}
