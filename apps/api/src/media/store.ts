import { mkdir, readFile, writeFile, rename, readdir, stat, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { mediaWorkspaceSchema } from '@content-studio/core'
import type { MediaWorkspace } from '@content-studio/core'
import { ProviderError } from '@content-studio/integrations'
export const emptyMedia = (): MediaWorkspace => ({
  assets: [],
  projects: [],
  manifests: [],
  profiles: {},
  flowUsage: [],
  balance: null,
})
export class MediaStore {
  constructor(
    readonly directory: string,
    readonly quota: number,
  ) {}
  async init() {
    await mkdir(join(this.directory, 'files'), { recursive: true, mode: 0o700 })
  }
  file(id: string) {
    if (!/^[a-f0-9-]{36}$/.test(id))
      throw new ProviderError('INVALID_INPUT', 'Invalid media identifier.')
    return join(this.directory, 'files', id + '.bin')
  }
  async read(): Promise<MediaWorkspace> {
    await this.init()
    try {
      const path = join(this.directory, 'index.json')
      if ((await stat(path)).size > 8388608) throw Error('Index limit')
      return mediaWorkspaceSchema.parse(JSON.parse(await readFile(path, 'utf8')))
    } catch (cause) {
      if ((cause as NodeJS.ErrnoException).code === 'ENOENT') return emptyMedia()
      throw new ProviderError(
        'STORAGE',
        'The private media index is unreadable. Restore it before importing or reviewing more media.',
      )
    }
  }
  async write(data: MediaWorkspace) {
    data.manifests = data.manifests.filter((m) =>
      data.projects.some(
        (p) =>
          p.productionId === m.productionId &&
          p.productionVersion === m.productionVersion &&
          p.revision === m.projectRevision,
      ),
    )
    const value = JSON.stringify(mediaWorkspaceSchema.parse(data))
    if (Buffer.byteLength(value) > 8388608)
      throw new ProviderError('STORAGE', 'The media metadata index reached its 8 MiB limit.')
    const temp = join(this.directory, randomUUID() + '.tmp')
    try {
      await writeFile(temp, value, { flag: 'wx', mode: 0o600 })
      await rename(temp, join(this.directory, 'index.json'))
    } finally {
      await rm(temp, { force: true })
    }
  }
  async usage() {
    await this.init()
    let bytes = 0
    const files = await readdir(join(this.directory, 'files'))
    for (const name of files) bytes += (await stat(join(this.directory, 'files', name))).size
    return { bytes, files: files.length }
  }
  async capacity(bytes: number, data: MediaWorkspace) {
    const usage = await this.usage()
    if (
      usage.bytes + bytes > this.quota ||
      usage.files >= 1000 ||
      data.assets.length >= 2000 ||
      data.flowUsage.length >= 1000 ||
      data.projects.length >= 1000
    )
      throw new ProviderError(
        'STORAGE',
        'Private media quota or record limit reached. No new import was stored.',
      )
  }
  async exclusive<T>(action: (data: MediaWorkspace) => Promise<T>) {
    await this.init()
    const lock = join(this.directory, '.write-lock')
    try {
      await mkdir(lock, { mode: 0o700 })
    } catch {
      throw new ProviderError(
        'BUSY',
        'Media storage is busy or an interrupted write needs owner review. No operation was queued.',
      )
    }
    try {
      return await action(await this.read())
    } finally {
      await rm(lock, { recursive: true })
    }
  }
}
