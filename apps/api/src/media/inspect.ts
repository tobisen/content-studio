import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { open } from 'node:fs/promises'
import { fileTypeFromFile } from 'file-type'
import { imageSize } from 'image-size'
import { z } from 'zod'
import { ProviderError } from '@content-studio/integrations'
import type { MediaAsset } from '@content-studio/core'
export type Inspection = Pick<
  MediaAsset,
  'mediaType' | 'kind' | 'width' | 'height' | 'durationSeconds' | 'metadataSource' | 'aspectRatio'
>
const exec = promisify(execFile)
const types = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const
function dimensions(width: number, height: number) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 16384 ||
    height > 16384 ||
    width * height > 100000000
  )
    throw new ProviderError('INVALID_INPUT', 'Media dimensions exceed the inspection limits.')
  return { width, height, aspectRatio: width / height }
}
export async function inspectMedia(path: string, ffprobePath: string): Promise<Inspection> {
  let detected: Awaited<ReturnType<typeof fileTypeFromFile>>
  try {
    detected = await fileTypeFromFile(path)
  } catch {
    /* Invalid/truncated signatures are rejected. */
  }
  const mediaType = types.find((t) => t === detected?.mime)
  if (!mediaType)
    throw new ProviderError(
      'INVALID_INPUT',
      'The actual file signature is unsupported. Import MP4, WebM, MOV, JPEG, PNG or WebP; executable and SVG files are rejected.',
    )
  const kind = mediaType.startsWith('image/') ? 'image' : 'video'
  if (kind === 'image') {
    const file = await open(path, 'r')
    try {
      const buffer = Buffer.alloc(2 * 1024 * 1024),
        { bytesRead } = await file.read(buffer, 0, buffer.length, 0)
      const size = imageSize(buffer.subarray(0, bytesRead))
      let { width, height } = size
      if (size.orientation && size.orientation >= 5) [width, height] = [height, width]
      return {
        mediaType,
        kind,
        ...dimensions(width, height),
        durationSeconds: null,
        metadataSource: 'image-header',
      }
    } catch (cause) {
      if (cause instanceof ProviderError) throw cause
      throw new ProviderError(
        'INVALID_INPUT',
        'Image headers are invalid or exceed the bounded inspection window.',
      )
    } finally {
      await file.close()
    }
  }
  try {
    const { stdout } = await exec(
      ffprobePath,
      [
        '-v',
        'error',
        '-protocol_whitelist',
        'file',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=width,height,duration:stream_tags=rotate:stream_side_data=rotation:format=duration',
        '-of',
        'json',
        path,
      ],
      { timeout: 15000, maxBuffer: 65536, windowsHide: true },
    )
    const number = z.coerce.number().finite()
    const result = z
      .object({
        streams: z
          .array(
            z.object({
              width: number,
              height: number,
              duration: z.string().optional(),
              tags: z.object({ rotate: z.string().optional() }).optional(),
              side_data_list: z.array(z.object({ rotation: number.optional() })).optional(),
            }),
          )
          .min(1),
        format: z.object({ duration: z.string().optional() }).optional(),
      })
      .parse(JSON.parse(stdout))
    const stream = result.streams[0]!,
      duration = Number(stream.duration ?? result.format?.duration)
    let { width, height } = stream
    const rotation =
      stream.side_data_list?.find((s) => s.rotation !== undefined)?.rotation ??
      Number(stream.tags?.rotate ?? 0)
    if (Math.abs(rotation) % 180 === 90) [width, height] = [height, width]
    return {
      mediaType,
      kind,
      ...dimensions(width, height),
      durationSeconds: Number.isFinite(duration) && duration > 0 ? duration : null,
      metadataSource: 'ffprobe',
    }
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === 'ENOENT')
      return {
        mediaType,
        kind,
        width: null,
        height: null,
        aspectRatio: null,
        durationSeconds: null,
        metadataSource: 'unavailable',
      }
    if (cause instanceof ProviderError) throw cause
    throw new ProviderError(
      'INVALID_INPUT',
      'Video inspection failed or timed out. Import a valid self-contained clip, not a playlist or external media reference.',
    )
  }
}
