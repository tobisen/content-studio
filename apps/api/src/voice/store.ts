import { mkdir, readFile, readdir, writeFile, rename, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { createHmac, randomUUID, randomBytes } from 'node:crypto'
import { generationRecordSchema } from '@content-studio/core'
import type { GenerationInput, GenerationRecord } from '@content-studio/core'
import { ProviderError } from '@content-studio/integrations'
const diskRecordSchema = generationRecordSchema.extend({
  fingerprint: generationRecordSchema.shape.voiceName,
})
export class VoiceStore {
  private initialization: Promise<void> | undefined
  private secret: Buffer | undefined
  constructor(
    private readonly directory: string,
    private readonly maximumBytes: number,
  ) {}
  private async init() {
    await (this.initialization ??= (async () => {
      await mkdir(this.directory, { recursive: true, mode: 0o700 })
      await Promise.all(
        ['records', 'audio', 'fingerprints'].map((name) =>
          mkdir(join(this.directory, name), { recursive: true, mode: 0o700 }),
        ),
      )
      const keyPath = join(this.directory, '.fingerprint-key')
      try {
        await writeFile(keyPath, randomBytes(32), { flag: 'wx', mode: 0o600 })
      } catch (cause) {
        if ((cause as NodeJS.ErrnoException).code !== 'EEXIST') throw cause
      }
      this.secret = await readFile(keyPath)
      if (this.secret.length !== 32)
        throw new ProviderError(
          'STORAGE',
          'The local fingerprint key is invalid. No paid request was sent.',
        )
    })())
  }
  async fingerprint(input: GenerationInput): Promise<string> {
    await this.init()
    // A persistent local HMAC key keeps deduplication stable across token changes/restarts.
    return createHmac('sha256', this.secret!)
      .update(
        JSON.stringify({
          ...(input.productionId
            ? { productionId: input.productionId, productionVersion: input.productionVersion }
            : {}),
          channelId: input.channelId,
          voiceId: input.voiceId,
          modelId: input.modelId,
          text: input.text,
          settings: Object.fromEntries(
            Object.entries(input.settings).sort(([a], [b]) => a.localeCompare(b)),
          ),
        }),
      )
      .digest('hex')
  }
  async get(id: string): Promise<GenerationRecord | null> {
    await this.init()
    try {
      return generationRecordSchema.parse(
        JSON.parse(await readFile(join(this.directory, 'records', `${id}.json`), 'utf8')),
      )
    } catch (cause) {
      if ((cause as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw new ProviderError(
        'STORAGE',
        'Local generation history is unreadable. No paid request was sent.',
      )
    }
  }
  async matches(id: string, fingerprint: string) {
    const record = diskRecordSchema.parse(
      JSON.parse(await readFile(join(this.directory, 'records', `${id}.json`), 'utf8')),
    )
    return record.fingerprint === fingerprint
  }
  async list(channelId: string): Promise<GenerationRecord[]> {
    await this.init()
    const names = (await readdir(join(this.directory, 'records'))).filter((name) =>
      /^[0-9a-f-]{36}\.json$/.test(name),
    )
    const records = await Promise.all(names.map((name) => this.get(name.slice(0, -5))))
    return records
      .filter(
        (record): record is GenerationRecord => record !== null && record.channelId === channelId,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100)
  }
  async assertCapacity() {
    await this.init()
    const files = await readdir(join(this.directory, 'audio'))
    const sizes = await Promise.all(
      files.map((name) => stat(join(this.directory, 'audio', name)).then((info) => info.size)),
    )
    const count = (await readdir(join(this.directory, 'records'))).filter((name) =>
      name.endsWith('.json'),
    ).length
    // Reserve headroom for a full bounded response before sending a paid request.
    if (
      sizes.reduce((sum, value) => sum + value, 0) + 10 * 1024 * 1024 > this.maximumBytes ||
      count >= 1000
    )
      throw new ProviderError(
        'STORAGE',
        'Local audio storage is full. Archive the data before another generation.',
      )
  }
  async reserve(record: GenerationRecord, fingerprint: string) {
    await this.init()
    try {
      await writeFile(
        join(this.directory, 'records', `${record.id}.json`),
        JSON.stringify({ ...record, fingerprint }),
        { flag: 'wx', mode: 0o600 },
      )
    } catch {
      throw new ProviderError(
        'DUPLICATE',
        'This request ID already exists or could not be reserved. No paid request was sent.',
      )
    }
    try {
      await mkdir(join(this.directory, 'fingerprints', fingerprint), { mode: 0o700 })
    } catch (cause) {
      await this.update({ ...record, state: 'failed', errorCode: 'DUPLICATE' })
      if ((cause as NodeJS.ErrnoException).code === 'EEXIST')
        throw new ProviderError(
          'DUPLICATE',
          'Identical script, voice, model and settings were already submitted for this channel. Check generation history before starting another take.',
        )
      throw new ProviderError(
        'STORAGE',
        'Could not reserve local generation storage. No paid request was sent.',
      )
    }
  }
  async update(record: GenerationRecord): Promise<void> {
    const current = diskRecordSchema.parse(
      JSON.parse(await readFile(join(this.directory, 'records', `${record.id}.json`), 'utf8')),
    )
    const temporary = join(this.directory, 'records', `${record.id}.${randomUUID()}.tmp`)
    await writeFile(temporary, JSON.stringify({ ...record, fingerprint: current.fingerprint }), {
      mode: 0o600,
      flag: 'wx',
    })
    await rename(temporary, join(this.directory, 'records', `${record.id}.json`))
  }
  async writeAudio(id: string, audio: Uint8Array) {
    await writeFile(join(this.directory, 'audio', `${id}.mp3`), audio, { flag: 'wx', mode: 0o600 })
  }
  async assertAudioFile(id: string, bytes: number) {
    try {
      if ((await stat(join(this.directory, 'audio', `${id}.mp3`))).size !== bytes)
        throw Error('Size mismatch')
    } catch {
      throw new ProviderError(
        'STORAGE',
        'Saved narration audio is missing or has a different size. Restore it before assembly.',
      )
    }
  }
  async readAudio(id: string) {
    return readFile(join(this.directory, 'audio', `${id}.mp3`))
  }
}
