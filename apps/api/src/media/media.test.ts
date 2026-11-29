import { afterEach, describe, it, expect, vi } from 'vitest'
import { mkdtemp, rm, readdir, writeFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { createApp } from '../app'
import { parseEnv } from '../env'
import { ContentStore } from '../content/store'
import { VoiceStore } from '../voice/store'
import { MediaStore } from './store'
import { DisabledGoogleVideoProvider } from '@content-studio/integrations'
import type { Inspection } from './inspect'
import { contentBrief, samplePackage } from '../../../../tests/fixtures/content'
import type { MediaAsset, MediaProject, Production } from '@content-studio/core'
const token = 'local-media-token-for-test-only-32-characters'
const headers = {
  host: '127.0.0.1:3001',
  origin: 'http://127.0.0.1:4173',
  authorization: `Bearer ${token}`,
}
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2JeYAAAAASUVORK5CYII=',
  'base64',
)
const paths: string[] = [],
  apps: ReturnType<typeof createApp>[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()))
  await Promise.all(paths.splice(0).map((p) => rm(p, { recursive: true, force: true })))
})
async function setup(
  extra: Record<string, unknown> = {},
  path?: string,
  inspect?: () => Promise<Inspection>,
) {
  const dir = path ?? (await mkdtemp(join(tmpdir(), 'cs-media-')))
  if (!path) paths.push(dir)
  const env = parseEnv({
    NODE_ENV: 'test',
    LOCAL_ACCESS_TOKEN: token,
    CONTENT_DATA_DIR: join(dir, 'content'),
    VOICE_DATA_DIR: join(dir, 'voice'),
    MEDIA_DATA_DIR: join(dir, 'media'),
    GOOGLE_API_KEY: 'server-private-google-key',
    ...extra,
  })
  const content = new ContentStore(env.CONTENT_DATA_DIR),
    voice = new VoiceStore(env.VOICE_DATA_DIR, env.VOICE_STORAGE_MAX_BYTES),
    store = new MediaStore(env.MEDIA_DATA_DIR, env.MEDIA_STORAGE_MAX_BYTES)
  const app = createApp(env, {
    contentStore: content,
    store: voice,
    mediaStore: store,
    ...(inspect ? { inspectMedia: inspect } : {}),
  })
  apps.push(app)
  return { app, dir, env, content, voice, store }
}
async function post(
  app: ReturnType<typeof createApp>,
  url: string,
  body: unknown,
  custom = headers,
) {
  return app.inject({
    method: 'POST',
    url,
    payload: JSON.stringify(body),
    headers: { ...custom, 'content-type': 'application/json' },
  })
}
async function production(app: ReturnType<typeof createApp>) {
  const created = await post(app, '/api/content/productions', {
    channelId: 'extraordinary-earth',
    brief: contentBrief,
  })
  const p = created.json<Production>()
  const saved = await post(app, `/api/content/productions/${p.id}/save`, {
    baseVersion: 1,
    content: samplePackage,
    status: 'draft',
  })
  expect(saved.statusCode).toBe(200)
  return saved.json<Production>()
}
const origin = (p: Production) => ({ productionId: p.id, productionVersion: 2, sceneId: 'scene-1' })
async function upload(
  app: ReturnType<typeof createApp>,
  p: Production,
  bytes = png,
  custom = headers,
  overrides: Record<string, string> = {},
) {
  const query = new URLSearchParams({
    ...origin(p),
    productionVersion: '2',
    filename: '../../unsafe.png',
    source: 'google-flow',
    model: 'Veo 3.1 Lite',
    ...overrides,
  })
  return app.inject({
    method: 'POST',
    url: '/api/media/import?' + query,
    payload: bytes,
    headers: { ...custom, 'content-type': 'application/octet-stream' },
  })
}
async function open(app: ReturnType<typeof createApp>, p: Production, version = 2) {
  const response = await post(app, '/api/media/projects/open', {
    productionId: p.id,
    productionVersion: version,
  })
  expect(response.statusCode).toBe(200)
  return response.json<MediaProject>()
}
async function getWorkspace(app: ReturnType<typeof createApp>) {
  return (await app.inject({ url: '/api/media/workspace', headers })).json()
}
const inspectedVideo: Inspection = {
  mediaType: 'video/mp4',
  kind: 'video',
  width: 1080,
  height: 1920,
  aspectRatio: 9 / 16,
  durationSeconds: 15,
  metadataSource: 'ffprobe',
}
describe('Private media workflow critical safety', () => {
  it('streams, inspects and persists private assets; authorizes byte ranges and detects duplicates across restarts', async () => {
    const { app, dir, store } = await setup(),
      p = await production(app)
    const result = await upload(app, p)
    expect(result.statusCode, result.body).toBe(200)
    const a = result.json<MediaAsset>()
    expect(a).toMatchObject({
      originalFilename: 'unsafe.png',
      mediaType: 'image/png',
      width: 1,
      height: 1,
      reviewStatus: 'in-review',
      productionVersion: 2,
      sceneId: 'scene-1',
    })
    expect(a.promptReference).toBe(samplePackage.scenes[0]!.imagePrompt)
    expect(await readFile(store.file(a.blobId))).toEqual(png)
    const range = await app.inject({
      url: `/api/media/assets/${a.id}/file`,
      headers: { ...headers, range: 'bytes=0-7' },
    })
    expect(range.statusCode).toBe(206)
    expect(range.rawPayload).toEqual(png.subarray(0, 8))
    expect(range.headers['cache-control']).toBe('no-store')
    expect(
      (
        await app.inject({
          url: `/api/media/assets/${a.id}/file`,
          headers: { ...headers, range: 'bytes=999999-' },
        })
      ).statusCode,
    ).toBe(416)
    expect(
      (await app.inject({ url: `/api/media/assets/${a.id}/file`, headers: { host: headers.host } }))
        .statusCode,
    ).toBe(401)
    const next = await setup({}, dir)
    expect((await getWorkspace(next.app)).assets[0].id).toBe(a.id)
    expect((await upload(next.app, p)).statusCode).toBe(409)
    expect(
      (await readdir(join(store.directory, 'files'))).filter((n) => n.endsWith('.tmp')),
    ).toEqual([])
  })
  it('rejects cross-origin and unauthorized uploads before storage, and never exposes credentials', async () => {
    const { app, store } = await setup(),
      p = await production(app)
    expect(
      (await upload(app, p, png, { ...headers, origin: 'https://evil.test' })).statusCode,
    ).toBe(401)
    expect(
      (await upload(app, p, png, { ...headers, authorization: 'Bearer incorrect' })).statusCode,
    ).toBe(401)
    expect((await store.read()).assets).toHaveLength(0)
    const config = await app.inject({ url: '/api/media/config' })
    expect(config.body).not.toContain('server-private-google-key')
    expect(config.json().directApi).toMatchObject({
      configured: true,
      verified: false,
      generationEnabled: false,
      supportedModels: [],
    })
    expect((await post(app, '/api/google-video/generate', {})).json().error.code).toBe(
      'UNSUPPORTED',
    )
    expect((await post(app, '/api/google-video/verify', {})).json().error.code).toBe('UNSUPPORTED')
    const boundary = new DisabledGoogleVideoProvider()
    await expect(boundary.generate()).rejects.toMatchObject({ code: 'UNSUPPORTED' })
    await expect(boundary.poll()).rejects.toMatchObject({ code: 'UNSUPPORTED' })
    expect(fetch).not.toHaveBeenCalled()
  })
  it.each([
    Buffer.from('MZ executable disguised as a video'),
    Buffer.from('<svg onload="alert(1)"></svg>'),
    Buffer.from('<html>not a png</html>'),
  ])('rejects spoofed file types without keeping temporary bytes', async (bytes) => {
    const { app, store } = await setup(),
      p = await production(app)
    expect((await upload(app, p, bytes)).statusCode).toBe(422)
    expect((await store.read()).assets).toHaveLength(0)
    expect(await readdir(join(store.directory, 'files'))).toEqual([])
  })
  it('bounds size, quotas and invalid associations; rejects forged selection and stale scene saves', async () => {
    const { app, store } = await setup({ MEDIA_MAX_FILE_BYTES: 1024 }),
      p = await production(app)
    expect((await upload(app, p, Buffer.alloc(2048))).statusCode).toBe(422)
    expect((await upload(app, p, png, headers, { sceneId: 'scene-12' })).statusCode).toBe(422)
    const project = await open(app, p)
    expect(
      (
        await post(app, '/api/media/projects/save', {
          project: {
            ...project,
            scenes: project.scenes.map((s, i) => (i ? s : { ...s, selectedAssetId: randomUUID() })),
          },
          baseRevision: project.revision,
        })
      ).statusCode,
    ).toBe(422)
    expect(
      (await post(app, '/api/media/projects/save', { project, baseRevision: 100 })).statusCode,
    ).toBe(409)
    const data = await store.read()
    await writeFile(store.file(randomUUID()), Buffer.alloc(1048576))
    const constrained = new MediaStore(store.directory, 1048576)
    await expect(constrained.capacity(1, data)).rejects.toMatchObject({ code: 'STORAGE' })
  })
  it('requires fresh review after explicit take reuse for changed storyboard versions', async () => {
    const { app } = await setup(),
      p = await production(app),
      a = (await upload(app, p)).json<MediaAsset>()
    expect(
      (
        await post(app, `/api/media/assets/${a.id}/review`, {
          status: 'approved',
          notes: 'Owner inspected anatomy and continuity.',
        })
      ).statusCode,
    ).toBe(200)
    const changed = structuredClone(samplePackage)
    changed.scenes[0]!.videoPrompt = 'Changed subject and environment'
    const next = (
      await post(app, `/api/content/productions/${p.id}/save`, {
        baseVersion: 2,
        content: changed,
        status: 'draft',
      })
    ).json<Production>()
    const project = await open(app, next, 3)
    expect(project.scenes[0]!.selectedAssetId).toBeNull()
    const attached = await post(app, `/api/media/assets/${a.id}/attach`, {
      ...origin(p),
      productionVersion: 3,
    })
    expect(attached.statusCode).toBe(200)
    expect(attached.json()).toMatchObject({
      reviewStatus: 'in-review',
      originAssetId: a.id,
      blobId: a.blobId,
      productionVersion: 3,
    })
    const oldManifest = (
      await post(app, '/api/media/manifests', { productionId: p.id, productionVersion: 2 })
    ).json()
    expect(oldManifest.readyForAssembly).toBe(false)
    expect(oldManifest.warnings.join(' ')).toContain('newer production version')
  })
  it('builds and persists an assembly manifest only with reviewed media, valid narration and explicit readiness', async () => {
    const { app, voice, store } = await setup({}, undefined, async () => inspectedVideo),
      p = await production(app)
    for (let i = 0; i < 3; i++) {
      const asset = (
        await upload(app, p, Buffer.from('mock-container-' + i), headers, {
          sceneId: `scene-${i + 1}`,
        })
      ).json<MediaAsset>()
      expect(asset.id).toBeTruthy()
      await post(app, `/api/media/assets/${asset.id}/review`, {
        status: 'approved',
        notes: 'Owner-reviewed test fixture',
      })
    }
    const project = await open(app, p)
    const audioId = randomUUID()
    await voice.reserve(
      {
        id: audioId,
        channelId: 'extraordinary-earth',
        voiceId: 'test',
        voiceName: 'Mock',
        modelId: 'test',
        characterCount: 1,
        createdAt: new Date().toISOString(),
        state: 'succeeded',
        errorCode: null,
        estimatedCredits: 1,
        providerReportedCharacterCost: null,
        durationSeconds: 45,
        bytes: 100,
        saved: true,
        productionId: p.id,
        productionVersion: 2,
      },
      'fixture fingerprint',
    )
    await voice.writeAudio(audioId, Buffer.alloc(100))
    project.assembly.narrationAssetId = audioId
    project.scenes.forEach((s) => {
      s.ready = true
      s.status = 'approved'
    })
    const saved = await post(app, '/api/media/projects/save', {
      project,
      baseRevision: project.revision,
    })
    expect(saved.statusCode).toBe(200)
    const response = await post(app, '/api/media/manifests', {
      productionId: p.id,
      productionVersion: 2,
    })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      readyForAssembly: true,
      plannedDurationSeconds: 45,
      availableVideoDurationSeconds: 45,
      sourceAudio: 'mute',
    })
    expect(response.json().scenes.every((s: { assetId: string }) => s.assetId)).toBe(true)
    expect((await getWorkspace(app)).manifests[0].id).toBe(response.json().id)
    expect((await getWorkspace(app)).manifests).toHaveLength(1)
    const a = (await getWorkspace(app)).assets[0]
    await rm(store.file(a.blobId))
    const missing = (
      await post(app, '/api/media/manifests', { productionId: p.id, productionVersion: 2 })
    ).json()
    expect(missing.readyForAssembly).toBe(false)
    expect(missing.scenes[0].warnings.join(' ')).toContain('Selected media file is missing')
    await post(app, `/api/media/assets/${a.id}/review`, {
      status: 'rejected',
      notes: 'Artifacts spotted',
    })
    expect((await getWorkspace(app)).manifests).toHaveLength(0)
    const rejected = (
      await post(app, '/api/media/manifests', { productionId: p.id, productionVersion: 2 })
    ).json()
    expect(rejected.readyForAssembly).toBe(false)
    expect(rejected.scenes.some((s: { assetId: null }) => s.assetId === null)).toBe(true)
  })
  it('blocks readiness for short, uninspected or wrong-ratio video and rejects unrelated narration', async () => {
    const inspect = vi.fn(async () => ({
        ...inspectedVideo,
        durationSeconds: 4,
        aspectRatio: 16 / 9,
      })),
      { app } = await setup({}, undefined, inspect),
      p = await production(app)
    const asset = (await upload(app, p, Buffer.from('mock-short-container'))).json<MediaAsset>()
    await post(app, `/api/media/assets/${asset.id}/review`, { status: 'approved', notes: '' })
    const project = await open(app, p)
    project.scenes[0]!.ready = true
    expect(
      (await post(app, '/api/media/projects/save', { project, baseRevision: project.revision }))
        .statusCode,
    ).toBe(422)
    project.scenes[0]!.ready = false
    project.assembly.narrationAssetId = randomUUID()
    expect(
      (await post(app, '/api/media/projects/save', { project, baseRevision: project.revision }))
        .statusCode,
    ).toBe(422)
    expect((await post(app, `/api/media/assets/${asset.id}/inspect`, {})).statusCode).toBe(200)
    expect((await getWorkspace(app)).assets[0].reviewStatus).toBe('in-review')
  })
  it('records manual Flow credits separately from estimates with idempotent entry IDs', async () => {
    const { app } = await setup(),
      p = await production(app),
      body = {
        ...origin(p),
        id: randomUUID(),
        model: 'Veo 3.1 Lite',
        durationSeconds: 8,
        generations: 2,
        confirmedCredits: 18,
      }
    const entry = await post(app, '/api/media/flow/usage', body)
    expect(entry.statusCode).toBe(200)
    expect(entry.json()).toMatchObject({ estimatedCredits: 20, confirmedCredits: 18 })
    expect((await post(app, '/api/media/flow/usage', body)).statusCode).toBe(409)
    expect((await post(app, '/api/media/flow/balance', { credits: 782 })).json().credits).toBe(782)
    expect((await getWorkspace(app)).flowUsage).toHaveLength(1)
  })
  it('fails closed on an interrupted write lock or corrupt metadata', async () => {
    const { app, store } = await setup(),
      p = await production(app)
    await store.init()
    await mkdir(join(store.directory, '.write-lock'))
    expect((await upload(app, p)).statusCode).toBe(409)
    await rm(join(store.directory, '.write-lock'), { recursive: true })
    await writeFile(join(store.directory, 'index.json'), 'broken')
    expect((await app.inject({ url: '/api/media/workspace', headers })).statusCode).toBe(507)
  })
})
