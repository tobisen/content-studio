import type { FullConfig } from '@playwright/test'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, basename } from 'node:path'
export default async function teardown(config: FullConfig) {
  const path: unknown = config.metadata.mediaTestRoot
  if (
    typeof path === 'string' &&
    dirname(path) === tmpdir() &&
    basename(path).startsWith('content-studio-e2e-')
  )
    await rm(path, { recursive: true, force: true })
}
