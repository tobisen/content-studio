import {
  companionPairSchema,
  companionSessionSchema,
  companionWorkspaceSchema,
  companionProjectInputSchema,
  companionPromptInputSchema,
  companionImportQuerySchema,
  companionDisconnectedSchema,
  companionPrepareSchema,
  mediaProjectSchema,
  mediaAssetSchema,
  voiceErrorSchema,
} from '@content-studio/core'
import type { MediaOrigin } from '@content-studio/core'

const backend = 'http://127.0.0.1:3001/api/companion'
export class CompanionError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}
export class CompanionClient {
  private token = ''
  private expiresAt = 0
  private epoch = 0
  private pending = new Set<AbortController>()
  private async request(operation: string, body: BodyInit, credential: string, binary = false) {
    const epoch = this.epoch
    const controller = new AbortController()
    this.pending.add(controller)
    const timeout = setTimeout(() => controller.abort(), binary ? 140000 : 15000)
    try {
      const response = await fetch(`${backend}/${operation}`, {
        method: 'POST',
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${credential}`,
          'Content-Type': binary ? 'application/octet-stream' : 'application/json',
        },
        body,
      })
      const value: unknown = await response.json()
      if (epoch !== this.epoch)
        throw new CompanionError('UNAUTHORIZED', 'Connection was cleared. Pair again.')
      if (!response.ok) {
        const parsed = voiceErrorSchema.safeParse(value)
        throw new CompanionError(
          parsed.success ? parsed.data.error.code : 'UNAVAILABLE',
          parsed.success ? parsed.data.error.message : 'Local backend rejected the request.',
        )
      }
      return value
    } catch (cause) {
      if (cause instanceof CompanionError) throw cause
      throw new CompanionError(
        'CONNECTION',
        'Cannot complete the local request. Check Content Studio on 127.0.0.1:3001 and the extension ID. No retry was made; check Media Studio before repeating an import.',
      )
    } finally {
      clearTimeout(timeout)
      this.pending.delete(controller)
    }
  }
  async pair(localToken: string) {
    this.clear()
    const epoch = this.epoch
    const result = companionSessionSchema.parse(
      await this.request('pair', JSON.stringify(companionPairSchema.parse({})), localToken),
    )
    if (epoch !== this.epoch)
      throw new CompanionError('UNAUTHORIZED', 'Pairing was cancelled. Pair again.')
    this.token = result.token
    this.expiresAt = Date.parse(result.expiresAt)
    return result.expiresAt
  }
  private credential() {
    if (!this.token || Date.now() >= this.expiresAt) {
      this.clear()
      throw new CompanionError(
        'UNAUTHORIZED',
        'Connection expired. Pair again; credentials are kept only in panel memory.',
      )
    }
    return this.token
  }
  private async json(operation: string, value: unknown) {
    try {
      return await this.request(operation, JSON.stringify(value), this.credential())
    } catch (cause) {
      if (cause instanceof CompanionError && cause.code === 'UNAUTHORIZED') this.clear()
      throw cause
    }
  }
  async workspace() {
    return companionWorkspaceSchema.parse(
      await this.json('workspace', companionPairSchema.parse({})),
    )
  }
  async open(productionId: string, productionVersion: number) {
    return mediaProjectSchema.parse(
      await this.json(
        'open',
        companionProjectInputSchema.parse({ productionId, productionVersion }),
      ),
    )
  }
  async prompt(origin: MediaOrigin, baseRevision: number, promptText: string, imagePrompt: string) {
    return mediaProjectSchema.parse(
      await this.json(
        'prompt',
        companionPromptInputSchema.parse({ origin, baseRevision, promptText, imagePrompt }),
      ),
    )
  }
  async prepare(origin: MediaOrigin, baseRevision: number) {
    return mediaProjectSchema.parse(
      await this.json('prepare', companionPrepareSchema.parse({ origin, baseRevision })),
    )
  }
  async upload(
    origin: MediaOrigin,
    baseRevision: number,
    file: File,
    source: 'google-flow' | 'local-import',
    maxFileBytes: number,
  ) {
    if (!file.size || file.size > maxFileBytes)
      throw new CompanionError(
        'INVALID_INPUT',
        'The file is empty or exceeds the configured media upload limit.',
      )
    const input = companionImportQuerySchema.parse({
      ...origin,
      baseRevision,
      filename: file.name,
      source,
    })
    const query = new URLSearchParams(
      Object.entries(input).map(([key, value]) => [key, String(value)]),
    )
    try {
      return mediaAssetSchema.parse(
        await this.request(`import?${query}`, file, this.credential(), true),
      )
    } catch (cause) {
      if (cause instanceof CompanionError && cause.code === 'UNAUTHORIZED') this.clear()
      throw cause
    }
  }
  clear() {
    this.epoch++
    this.token = ''
    this.expiresAt = 0
    for (const controller of this.pending) controller.abort()
    this.pending.clear()
  }
  async disconnect() {
    const token = this.token
    this.clear()
    try {
      if (token) companionDisconnectedSchema.parse(await this.request('disconnect', '{}', token))
    } finally {
      this.clear()
    }
  }
}
