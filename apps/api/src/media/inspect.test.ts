import { afterEach, it, expect } from 'vitest'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { inspectMedia } from './inspect'
const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((p) => rm(p, { recursive: true, force: true })))
})
async function container() {
  const dir = await mkdtemp(join(tmpdir(), 'cs-inspect-'))
  dirs.push(dir)
  const file = join(dir, 'probe.bin')
  await writeFile(file, Buffer.from('000000186674797069736f6d0000020069736f6d69736f32', 'hex'))
  return file
}
it('labels video metadata unavailable when ffprobe is absent; does not invent duration or resolution', async () => {
  const result = await inspectMedia(await container(), '/does-not-exist-content-studio-ffprobe')
  expect(result).toMatchObject({
    mediaType: 'video/mp4',
    metadataSource: 'unavailable',
    durationSeconds: null,
    width: null,
    height: null,
    aspectRatio: null,
  })
})
it('rejects failed video inspection rather than trusting a spoofed container header', async () => {
  await expect(inspectMedia(await container(), process.execPath)).rejects.toMatchObject({
    code: 'INVALID_INPUT',
  })
})
