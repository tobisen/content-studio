import { mkdir, readFile, writeFile, rename, readdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID, randomBytes, createHmac } from 'node:crypto'
import { productionSchema, contentUsageSchema, channelDefaultsSchema } from '@content-studio/core'
import type { Production, ContentUsage, ChannelDefaults } from '@content-studio/core'
import { ProviderError } from '@content-studio/integrations'
export type Receipt = ContentUsage & { fingerprint: string }
export class ContentStore {
  private initialized: Promise<void> | undefined
  constructor(readonly directory: string) {}
  private async init() {
    await (this.initialized ??= (async () => {
      for (const name of ['productions', 'requests'])
        await mkdir(join(this.directory, name), { recursive: true, mode: 0o700 })
      try {
        await writeFile(join(this.directory, '.fingerprint-key'), randomBytes(32), {
          flag: 'wx',
          mode: 0o600,
        })
      } catch (cause) {
        if ((cause as NodeJS.ErrnoException).code !== 'EEXIST') throw cause
      }
    })())
  }
  async exclusive<T>(action: () => Promise<T>): Promise<T> {
    await this.init()
    const path = join(this.directory, '.write-lock')
    try {
      await mkdir(path, { mode: 0o700 })
    } catch {
      throw new ProviderError(
        'BUSY',
        'The content store is busy or has an interrupted operation. No request was queued. Check STATUS recovery instructions before removing a stale lock.',
      )
    }
    try {
      return await action()
    } finally {
      await rm(path, { recursive: true })
    }
  }
  async fingerprint(value: unknown) {
    await this.init()
    const key = await readFile(join(this.directory, '.fingerprint-key'))
    if (key.length !== 32)
      throw new ProviderError('STORAGE', 'The content fingerprint key is invalid.')
    return createHmac('sha256', key).update(JSON.stringify(value)).digest('hex')
  }
  private async read(folder: string, id: string): Promise<unknown | null> {
    await this.init()
    try {
      return JSON.parse(
        await readFile(join(this.directory, folder, `${id}.json`), 'utf8'),
      ) as unknown
    } catch (cause) {
      if ((cause as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw new ProviderError(
        'STORAGE',
        'Local content data is unreadable. No generation is safe until it is repaired.',
      )
    }
  }
  async put(folder: string, id: string, value: unknown, create = false) {
    await this.init()
    const data = JSON.stringify(value)
    if (Buffer.byteLength(data) > 2097152)
      throw new ProviderError('STORAGE', 'The local document exceeds the 2 MiB limit.')
    if (create) {
      await writeFile(join(this.directory, folder, `${id}.json`), data, { flag: 'wx', mode: 0o600 })
      return
    }
    const temp = join(this.directory, folder, `${id}.${randomUUID()}.tmp`)
    await writeFile(temp, data, { flag: 'wx', mode: 0o600 })
    await rename(temp, join(this.directory, folder, `${id}.json`))
  }
  async get(id: string) {
    const value = await this.read('productions', id)
    return value === null ? null : productionSchema.parse(value)
  }
  async productions() {
    await this.init()
    const names = (await readdir(join(this.directory, 'productions'))).filter((n) =>
      /^[a-f0-9-]{36}\.json$/.test(n),
    )
    return (await Promise.all(names.map((n) => this.get(n.slice(0, -5)))))
      .filter((p): p is Production => p !== null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }
  async receipts(): Promise<Receipt[]> {
    await this.init()
    const names = (await readdir(join(this.directory, 'requests'))).filter((n) =>
      /^[a-f0-9-]{36}\.json$/.test(n),
    )
    return Promise.all(
      names.map(async (n) => {
        const raw = await this.read('requests', n.slice(0, -5))
        const parsed = contentUsageSchema
          .extend({ fingerprint: productionSchema.shape.channelId })
          .parse(raw)
        return parsed
      }),
    )
  }
  async capacity() {
    await this.init()
    let bytes = 0
    for (const folder of ['productions', 'requests']) {
      const files = await readdir(join(this.directory, folder))
      if (files.length >= 1000)
        throw new ProviderError(
          'STORAGE',
          'The content record limit has been reached. Archive safely before adding more.',
        )
      for (const file of files) bytes += (await stat(join(this.directory, folder, file))).size
    }
    if (bytes + 2097152 > 104857600)
      throw new ProviderError('STORAGE', 'The content store is full. No paid request was sent.')
  }
  async profiles(): Promise<Record<string, ChannelDefaults>> {
    await this.init()
    const value = await this.read('', 'channel-profiles')
    if (value === null) return {}
    const { z } = await import('zod')
    return z.record(z.string(), channelDefaultsSchema).parse(value)
  }
}
