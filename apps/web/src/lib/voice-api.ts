import { voiceErrorSchema } from '@content-studio/core'
export class VoiceApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'VoiceApiError'
  }
}
export async function voiceRequest(
  path: string,
  token: string,
  body?: unknown,
  timeoutMs = 45000,
): Promise<Response> {
  let response: Response
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  } catch {
    throw new VoiceApiError(
      'CONNECTION',
      'The request could not be completed. A generation may still be running; check history before attempting anything else. No automatic retry was made.',
    )
  }
  if (!response.ok) {
    const safe = voiceErrorSchema.safeParse(await response.json().catch(() => null))
    throw new VoiceApiError(
      safe.success ? safe.data.error.code : 'UNAVAILABLE',
      safe.success
        ? safe.data.error.message
        : 'The local voice API is unavailable. No automatic retry was made.',
    )
  }
  return response
}
