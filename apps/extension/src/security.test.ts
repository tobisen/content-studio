import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { CompanionClient } from './client'
import { isFlowUrl } from './flow'
import { companionSceneState } from '@content-studio/core'

afterEach(() => vi.useRealTimers())
const session = { token: 'a'.repeat(64), expiresAt: new Date(Date.now() + 1800000).toISOString() }
const workspace = { productions: [], assets: [], maxFileBytes: 104857600 }
function reply(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}
describe('Extension permission and request boundaries', () => {
  it('requests only required permissions with no Google hosts, external messaging, content scripts or remote code', async () => {
    const manifest = JSON.parse(
      await readFile(new URL('../public/manifest.json', import.meta.url), 'utf8'),
    )
    expect(manifest.manifest_version).toBe(3)
    expect(manifest.permissions).toEqual(['sidePanel', 'activeTab', 'clipboardWrite', 'scripting'])
    expect(manifest.host_permissions).toEqual(['http://127.0.0.1/*'])
    for (const field of ['externally_connectable', 'web_accessible_resources', 'content_scripts'])
      expect(manifest[field]).toBeUndefined()
    expect(manifest.optional_host_permissions).toEqual(['https://flow.google.com/*'])
    expect(manifest.content_security_policy.extension_pages).toContain(
      'connect-src http://127.0.0.1:3001;',
    )
    expect(manifest.content_security_policy.extension_pages).toContain("frame-src 'none'")
  })
  it('replaces the local token with a scoped token, pins the backend and rejects redirects', async () => {
    const mock = vi
      .mocked(fetch)
      .mockResolvedValueOnce(reply(session))
      .mockResolvedValueOnce(reply(workspace))
    const client = new CompanionClient()
    await client.pair('owner-local-token')
    await client.workspace()
    expect(mock.mock.calls.map(([url]) => url)).toEqual([
      'http://127.0.0.1:3001/api/companion/pair',
      'http://127.0.0.1:3001/api/companion/workspace',
    ])
    expect(mock.mock.calls[0]![1]).toMatchObject({
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      headers: { Authorization: 'Bearer owner-local-token' },
    })
    expect(mock.mock.calls[1]![1]).toMatchObject({
      headers: { Authorization: `Bearer ${session.token}` },
    })
    expect(JSON.stringify(mock.mock.calls[1])).not.toContain('owner-local-token')
  })
  it('fails before network on missing/expired credentials and rejects malformed responses', async () => {
    const client = new CompanionClient(),
      mock = vi.mocked(fetch)
    await expect(client.workspace()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    expect(mock).not.toHaveBeenCalled()
    mock.mockResolvedValueOnce(reply(session))
    await client.pair('local-token')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.parse(session.expiresAt) + 1)
    await expect(client.workspace()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    expect(mock).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
    mock.mockResolvedValueOnce(reply({ token: 'wrong', expiresAt: 'invalid' }))
    await expect(client.pair('local-token')).rejects.toThrow()
    await expect(client.workspace()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })
  it('clears credentials even when server revocation is unavailable; never retries', async () => {
    const client = new CompanionClient(),
      mock = vi.mocked(fetch)
    mock.mockResolvedValueOnce(reply(session)).mockRejectedValueOnce(Error('network failure'))
    await client.pair('local-token')
    await expect(client.disconnect()).rejects.toMatchObject({ code: 'CONNECTION' })
    await expect(client.workspace()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    expect(mock).toHaveBeenCalledTimes(2)
  })
  it('clears invalidated sessions; validates scene identities and file limits before dispatch', async () => {
    const client = new CompanionClient(),
      mock = vi.mocked(fetch)
    mock
      .mockResolvedValueOnce(reply(session))
      .mockResolvedValueOnce(
        reply(
          { error: { code: 'UNAUTHORIZED', message: 'Session expired', retryable: false } },
          401,
        ),
      )
    await client.pair('local-token')
    await expect(client.open('not-a-uuid', 1)).rejects.toThrow()
    await expect(
      client.upload(
        { productionId: 'not-a-uuid', productionVersion: 1, sceneId: 'scene-1' },
        0,
        new File(['abc'], 'test.mp4'),
        'google-flow',
        2,
      ),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' })
    expect(mock).toHaveBeenCalledTimes(1)
    await expect(client.workspace()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    await expect(client.workspace()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    expect(mock).toHaveBeenCalledTimes(2)
  })
  it('cancels in-flight requests when the panel clears its session', async () => {
    const client = new CompanionClient(),
      mock = vi.mocked(fetch)
    mock.mockResolvedValueOnce(reply(session))
    await client.pair('local-token')
    let signal: AbortSignal | undefined
    mock.mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          signal = init?.signal ?? undefined
          signal?.addEventListener('abort', () => reject(Error('aborted')))
        }),
    )
    const request = client.workspace()
    client.clear()
    await expect(request).rejects.toMatchObject({ code: 'CONNECTION' })
    expect(signal?.aborted).toBe(true)
    await expect(client.workspace()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })
  it('detects exact Flow tab URLs and rejects lookalikes without accessing any DOM or Google APIs', () => {
    for (const url of [
      'https://flow.google.com/',
      'https://flow.google.com/project/123',
      'https://labs.google/fx/tools/flow',
      'https://labs.google/fx/en/tools/flow/project/123',
    ])
      expect(isFlowUrl(url)).toBe(true)
    for (const url of [
      undefined,
      '',
      'http://flow.google.com/',
      'https://flow.google.com.evil.test/',
      'https://flow.google.com@evil.test',
      'https://evil.test@flow.google.com',
      'https://labs.google/fx/tools/flowing',
      'https://labs.google/fx/tools/image-fx',
      'https://flow.google.com:8443/',
    ])
      expect(isFlowUrl(url)).toBe(false)
  })
  it('only reports local evidence rather than invented live generation status', () => {
    expect(companionSceneState({ ready: false, selectedAssetId: null, promptText: '' }, [])).toBe(
      'pending-scene',
    )
    expect(
      companionSceneState({ ready: false, selectedAssetId: null, promptText: 'a prompt' }, []),
    ).toBe('prompt-prepared')
    expect(
      companionSceneState({ ready: false, selectedAssetId: 'take', promptText: 'a prompt' }, [
        { id: 'take', reviewStatus: 'in-review' },
      ]),
    ).toBe('awaiting-review')
    expect(
      companionSceneState({ ready: false, selectedAssetId: 'take', promptText: 'a prompt' }, [
        { id: 'take', reviewStatus: 'approved' },
      ]),
    ).toBe('approved')
  })
})
