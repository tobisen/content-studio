import { beforeEach, vi } from 'vitest'
// A missed mock must fail locally and in CI; automated tests cannot contact a paid provider.
beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw new Error('Unexpected network request: add a mocked response.')
    }),
  )
})
