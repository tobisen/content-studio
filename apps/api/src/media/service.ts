import { createHash, randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { rename, rm, stat } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { Transform, Readable } from 'node:stream'
import { basename } from 'node:path'
import { z } from 'zod'
import {
  mediaOriginSchema,
  mediaAssetSchema,
  mediaProjectSchema,
  flowUsageSchema,
  assemblyManifestSchema,
  initialMediaDefaults,
  standardMediaDefaults,
  defaultFlowPrompt,
  composeFlowPrompt,
  sceneWarnings,
  affectedVersion,
  flowEstimate,
  channels,
} from '@content-studio/core'
import type { MediaOrigin, MediaProject, MediaWorkspace, MediaAsset } from '@content-studio/core'
import { ProviderError } from '@content-studio/integrations'
import type { ContentService } from '../content/service.js'
import type { VoiceStore } from '../voice/store.js'
import type { ServerEnv } from '../env.js'
import { MediaStore } from './store.js'
import { inspectMedia } from './inspect.js'
export class MediaService {
  constructor(
    readonly store: MediaStore,
    readonly content: ContentService,
    readonly voice: VoiceStore,
    readonly env: ServerEnv,
    readonly inspect = inspectMedia,
  ) {}
  async origin(value: unknown) {
    const origin = mediaOriginSchema.parse(value),
      production = await this.content.require(origin.productionId)
    const version = production.versions.find((v) => v.version === origin.productionVersion)
    const index = Number(origin.sceneId.slice(6)) - 1,
      scene = version?.content.scenes[index]
    if (!version || !scene)
      throw new ProviderError('INVALID_INPUT', 'This production version/scene does not exist.')
    const fingerprint = createHash('sha256').update(JSON.stringify(scene)).digest('hex')
    return { origin, production, version, scene, fingerprint }
  }
  async project(data: MediaWorkspace, id: string, version: number) {
    const production = await this.content.require(id)
    const v = production.versions.find((v) => v.version === version)
    if (!v) throw new ProviderError('INVALID_INPUT', 'Unknown production version.')
    let project = data.projects.find(
      (p) => p.productionId === id && p.productionVersion === version,
    )
    if (!project) {
      if (data.projects.length >= 1000)
        throw new ProviderError('STORAGE', 'The media project limit has been reached.')
      const defaults =
        data.profiles[production.channelId] ??
        initialMediaDefaults[production.channelId] ??
        standardMediaDefaults
      project = {
        productionId: id,
        productionVersion: version,
        revision: 0,
        assembly: { narrationAssetId: null, targetResolution: '1080p', sourceAudio: 'mute' },
        scenes: v.content.scenes.map((s, i) => {
          const prompt = defaultFlowPrompt(s, defaults)
          return {
            sceneId: `scene-${i + 1}`,
            sceneFingerprint: createHash('sha256').update(JSON.stringify(s)).digest('hex'),
            prompt,
            promptText: composeFlowPrompt(prompt),
            imagePrompt: s.imagePrompt,
            selectedAssetId: null,
            status: 'planned',
            notes: '',
            ready: false,
          }
        }),
      }
      data.projects.push(project)
    }
    return { project, production }
  }
  async open(id: string, version: number) {
    return this.store.exclusive(async (data) => {
      const result = await this.project(data, id, version)
      await this.store.write(data)
      return result.project
    })
  }
  async update(input: { project: MediaProject; baseRevision: number }) {
    return this.store.exclusive(async (data) => {
      const proposed = mediaProjectSchema.parse(input.project),
        { project } = await this.project(data, proposed.productionId, proposed.productionVersion)
      if (input.baseRevision !== project.revision)
        throw new ProviderError(
          'CONFLICT',
          'The scene workspace changed. Reload before saving your local edits.',
        )
      if (
        proposed.scenes.length !== project.scenes.length ||
        proposed.scenes.some(
          (s, i) =>
            s.sceneId !== project.scenes[i]!.sceneId ||
            s.sceneFingerprint !== project.scenes[i]!.sceneFingerprint,
        )
      )
        throw new ProviderError(
          'INVALID_INPUT',
          'Storyboard identity cannot be edited here. Save a Content Engine version instead.',
        )
      for (const work of proposed.scenes) {
        const { scene, fingerprint } = await this.origin({
          sceneId: work.sceneId,
          productionId: proposed.productionId,
          productionVersion: proposed.productionVersion,
        })
        const asset = data.assets.find((a) => a.id === work.selectedAssetId)
        if (
          work.selectedAssetId &&
          (!asset ||
            asset.productionId !== proposed.productionId ||
            asset.productionVersion !== proposed.productionVersion ||
            asset.sceneId !== work.sceneId)
        )
          throw new ProviderError(
            'INVALID_INPUT',
            'Selected take belongs to another production/version/scene.',
          )
        if (work.ready && sceneWarnings(scene, work, asset, fingerprint).length)
          throw new ProviderError(
            'INVALID_INPUT',
            'Resolve the selected scene warnings before marking it ready.',
          )
        if (work.status === 'approved' && asset?.reviewStatus !== 'approved')
          throw new ProviderError(
            'INVALID_INPUT',
            'Approve the selected take before marking the scene approved.',
          )
      }
      proposed.scenes.forEach((s) => {
        if (s.ready) s.status = 'approved'
      })
      await this.validateAudio(
        proposed.assembly.narrationAssetId,
        proposed.productionId,
        proposed.productionVersion,
      )
      const updated = { ...proposed, revision: project.revision + 1 }
      data.projects[data.projects.indexOf(project)] = updated
      await this.store.write(data)
      return updated
    })
  }
  async import(
    originValue: unknown,
    stream: Readable,
    meta: {
      filename: string
      source: 'google-flow' | 'local-import'
      model: string | null
      declaredBytes: number | null
      expectedRevision?: number
    },
  ) {
    const { origin, production, fingerprint } = await this.origin(originValue)
    return this.store.exclusive(async (data) => {
      if (meta.expectedRevision !== undefined) {
        const project = data.projects.find(
          (p) =>
            p.productionId === origin.productionId &&
            p.productionVersion === origin.productionVersion,
        )
        if (!project || project.revision !== meta.expectedRevision)
          throw new ProviderError(
            'CONFLICT',
            'The media workspace changed. Reload and review the scene and prompts before importing.',
          )
      }
      const limit = this.env.MEDIA_MAX_FILE_BYTES
      if (meta.declaredBytes !== null && (meta.declaredBytes < 1 || meta.declaredBytes > limit))
        throw new ProviderError(
          'INVALID_INPUT',
          'The upload exceeds the configured file size limit.',
        )
      await this.store.capacity(meta.declaredBytes ?? limit, data)
      const id = randomUUID(),
        path = this.store.file(id),
        temp = path + '.tmp',
        hash = createHash('sha256')
      let bytes = 0
      try {
        await pipeline(
          stream,
          new Transform({
            transform(chunk: Buffer, _encoding, done) {
              bytes += chunk.length
              if (bytes > limit)
                return done(
                  new ProviderError(
                    'INVALID_INPUT',
                    'The upload exceeds the configured file size limit.',
                  ),
                )
              hash.update(chunk)
              done(null, chunk)
            },
          }),
          createWriteStream(temp, { flags: 'wx', mode: 0o600 }),
          { signal: AbortSignal.timeout(120000) },
        )
        if (!bytes || (meta.declaredBytes !== null && meta.declaredBytes !== bytes))
          throw new ProviderError('INVALID_INPUT', 'The uploaded file is empty or incomplete.')
        const sha256 = hash.digest('hex'),
          existing = data.assets.find((a) => a.sha256 === sha256)
        if (existing)
          throw new ProviderError(
            'DUPLICATE',
            `This file is already imported as ${existing.id}. Use Attach existing take to reuse it explicitly with a fresh review.`,
          )
        const inspected = await this.inspect(temp, this.env.MEDIA_FFPROBE_PATH)
        const originalFilename =
          Array.from(basename(meta.filename.replace(/\\/g, '/')))
            .filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127)
            .join('')
            .slice(0, 200) || 'imported-media'
        const { project } = await this.project(data, origin.productionId, origin.productionVersion)
        const asset = mediaAssetSchema.parse({
          ...origin,
          ...inspected,
          id,
          blobId: id,
          originAssetId: null,
          channelId: production.channelId,
          sceneFingerprint: fingerprint,
          originalFilename,
          bytes,
          sha256,
          source: meta.source,
          model: meta.model,
          promptReference:
            inspected.kind === 'image'
              ? project.scenes.find((s) => s.sceneId === origin.sceneId)!.imagePrompt
              : project.scenes.find((s) => s.sceneId === origin.sceneId)!.promptText,
          importedAt: new Date().toISOString(),
          reviewStatus: 'in-review',
          reviewNotes: '',
        })
        await rename(temp, path)
        data.assets.push(asset)
        const work = project.scenes.find((s) => s.sceneId === origin.sceneId)!
        if (!work.selectedAssetId) {
          work.selectedAssetId = id
          work.ready = false
          work.status = 'media-available'
          project.revision++
        }
        await this.store.write(data)
        return asset
      } finally {
        await rm(temp, { force: true })
      }
    })
  }
  async attach(id: string, originValue: MediaOrigin) {
    const { origin, production, fingerprint } = await this.origin(originValue)
    return this.store.exclusive(async (data) => {
      const source = data.assets.find((a) => a.id === id)
      if (!source) throw new ProviderError('INVALID_INPUT', 'Unknown media asset.')
      if (
        data.assets.some(
          (a) =>
            a.blobId === source.blobId &&
            a.productionId === origin.productionId &&
            a.productionVersion === origin.productionVersion &&
            a.sceneId === origin.sceneId,
        )
      )
        throw new ProviderError('DUPLICATE', 'This take is already associated with the scene.')
      await this.store.capacity(0, data)
      const asset = {
        ...source,
        ...origin,
        id: randomUUID(),
        originAssetId: source.id,
        channelId: production.channelId,
        sceneFingerprint: fingerprint,
        reviewStatus: 'in-review' as const,
        reviewNotes: 'Explicitly reattached: review against this storyboard version.',
        importedAt: new Date().toISOString(),
      }
      data.assets.push(asset)
      await this.store.write(data)
      return asset
    })
  }
  async review(id: string, status: MediaAsset['reviewStatus'], notes: string) {
    return this.store.exclusive(async (data) => {
      const asset = data.assets.find((a) => a.id === id)
      if (!asset) throw new ProviderError('INVALID_INPUT', 'Unknown media asset.')
      asset.reviewStatus = status
      asset.reviewNotes = notes
      for (const p of data.projects)
        for (const scene of p.scenes)
          if (scene.selectedAssetId === id) {
            scene.ready = false
            scene.status = status
            p.revision++
          }
      await this.store.write(data)
      return asset
    })
  }
  async validateAudio(id: string | null, productionId: string, version: number) {
    if (id === null) return null
    const record = await this.voice.get(id)
    if (
      !record ||
      !record.saved ||
      record.state !== 'succeeded' ||
      record.productionId !== productionId ||
      record.productionVersion !== version
    )
      throw new ProviderError(
        'INVALID_INPUT',
        'Narration must be saved audio from this production and version.',
      )
    await this.voice.assertAudioFile(id, record.bytes)
    return record
  }
  async manifest(id: string, version: number) {
    return this.store.exclusive(async (data) => {
      const { project, production } = await this.project(data, id, version),
        content = production.versions.find((v) => v.version === version)!.content
      const narration = await this.validateAudio(project.assembly.narrationAssetId, id, version)
      const scenes = await Promise.all(
        content.scenes.map(async (scene, i) => {
          const work = project.scenes[i]!,
            asset = data.assets.find((a) => a.id === work.selectedAssetId)
          const warnings = sceneWarnings(
            scene,
            work,
            asset,
            createHash('sha256').update(JSON.stringify(scene)).digest('hex'),
          )
          if (asset) {
            try {
              if ((await stat(this.store.file(asset.blobId))).size !== asset.bytes)
                warnings.push('Media file size changed since import.')
            } catch {
              warnings.push('Selected media file is missing.')
            }
          }
          if (!work.ready) warnings.push('Scene is not marked ready for assembly.')
          return {
            sceneId: work.sceneId,
            number: i + 1,
            title: scene.title,
            narration: scene.narrationSegment,
            plannedDurationSeconds: scene.durationSeconds,
            actualDurationSeconds: asset?.durationSeconds ?? null,
            assetId: asset?.reviewStatus === 'approved' ? asset.id : null,
            kind: asset?.kind ?? null,
            transition: scene.transition,
            warnings,
            ready: warnings.length === 0,
          }
        }),
      )
      const warnings: string[] = []
      if (affectedVersion(production, version))
        warnings.push(
          'A newer production version exists. Open it and explicitly reattach/review relevant takes; this older manifest is not current.',
        )
      if (!narration) warnings.push('Missing saved narration audio for this production version.')
      if (narration && narration.durationSeconds === null)
        warnings.push('Narration duration unavailable.')
      const planned = scenes.reduce((n, s) => n + s.plannedDurationSeconds, 0)
      if (
        Math.abs(planned - production.brief.durationSeconds) >
        Math.max(3, production.brief.durationSeconds * 0.15)
      )
        warnings.push('Planned scenes differ from the current target duration.')
      if (
        narration?.durationSeconds &&
        Math.abs(narration.durationSeconds - planned) > Math.max(2, planned * 0.15)
      )
        warnings.push(
          'Narration audio and planned footage durations differ; edit timing before rendering. Never loop footage.',
        )
      const manifest = assemblyManifestSchema.parse({
        id: randomUUID(),
        createdAt: new Date().toISOString(),
        productionId: id,
        productionVersion: version,
        projectRevision: project.revision,
        channelId: production.channelId,
        title: content.concept.workingTitle,
        aspectRatio: '9:16',
        ...project.assembly,
        narrationAudio: narration
          ? {
              assetId: narration.id,
              durationSeconds: narration.durationSeconds,
              type: 'audio/mpeg',
            }
          : null,
        scenes,
        plannedDurationSeconds: planned,
        availableVideoDurationSeconds: scenes
          .filter((s) => s.kind === 'video')
          .reduce((n, s) => n + (s.actualDurationSeconds ?? 0), 0),
        warnings,
        readyForAssembly: warnings.length === 0 && scenes.every((s) => s.ready),
        visualInspection: 'Owner review only; no AI visual inspection',
      })
      data.manifests = data.manifests.filter(
        (m) => m.productionId !== id || m.productionVersion !== version,
      )
      data.manifests.push(manifest)
      await this.store.write(data)
      return manifest
    })
  }
  async logFlow(input: unknown) {
    const schema = mediaOriginSchema
      .extend({
        id: z.string().uuid(),
        model: flowUsageSchema.shape.model,
        durationSeconds: flowUsageSchema.shape.durationSeconds,
        generations: flowUsageSchema.shape.generations,
        confirmedCredits: flowUsageSchema.shape.confirmedCredits,
      })
      .strict()
    const body = schema.parse(input),
      { production } = await this.origin({
        productionId: body.productionId,
        productionVersion: body.productionVersion,
        sceneId: body.sceneId,
      })
    return this.store.exclusive(async (data) => {
      if (data.flowUsage.some((r) => r.id === body.id))
        throw new ProviderError('DUPLICATE', 'This manual credit entry was already recorded.')
      await this.store.capacity(0, data)
      const rate = this.env.FLOW_PRICING_JSON.find((r) => r.model === body.model),
        estimate = flowEstimate(rate, body.durationSeconds, body.generations)
      const record = flowUsageSchema.parse({
        ...body,
        channelId: production.channelId,
        estimatedCredits: estimate,
        pricing: rate ?? null,
        timestamp: new Date().toISOString(),
      })
      data.flowUsage.push(record)
      await this.store.write(data)
      return record
    })
  }
  async reinspect(id: string) {
    return this.store.exclusive(async (data) => {
      const asset = data.assets.find((a) => a.id === id)
      if (!asset) throw new ProviderError('INVALID_INPUT', 'Unknown media asset.')
      const inspected = await this.inspect(
        this.store.file(asset.blobId),
        this.env.MEDIA_FFPROBE_PATH,
      )
      for (const a of data.assets.filter((a) => a.blobId === asset.blobId))
        Object.assign(a, inspected, { reviewStatus: 'in-review' })
      for (const p of data.projects)
        for (const s of p.scenes)
          if (data.assets.some((a) => a.blobId === asset.blobId && a.id === s.selectedAssetId)) {
            s.ready = false
            s.status = 'in-review'
            p.revision++
          }
      await this.store.write(data)
      return asset
    })
  }
  async library() {
    const data = await this.store.read(),
      productions = await this.content.store.productions()
    const audio = (await Promise.all(channels.map((c) => this.voice.list(c.id)))).flat()
    return {
      ...data,
      productions,
      voiceUsage: [...new Map(audio.map((a) => [a.id, a])).values()],
      audio: [
        ...new Map(
          audio.filter((a) => a.saved && a.state === 'succeeded').map((a) => [a.id, a]),
        ).values(),
      ],
    }
  }
}
