import type { CDPSession } from '@playwright/test'

// Native side panels are page targets but are not normal Playwright Page tabs.
// Use public CDP target sessions rather than substituting an extension tab or mocking Chrome APIs.
export async function nativePanel(cdp: CDPSession, targetId: string) {
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: false })
  let sequence = 0
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (cause: Error) => void }
  >()
  function received(event: { sessionId: string; message: string }) {
    if (event.sessionId !== sessionId) return
    const message = JSON.parse(event.message) as {
      id?: number
      error?: unknown
      result?: { exceptionDetails?: unknown; result?: { value?: unknown } }
    }
    if (message.id === undefined) return
    const callback = pending.get(message.id)
    if (!callback) return
    pending.delete(message.id)
    if (message.error || message.result?.exceptionDetails)
      callback.reject(Error('Native panel fixture evaluation failed.'))
    else callback.resolve(message.result?.result?.value)
  }
  cdp.on('Target.receivedMessageFromTarget', received)
  return {
    async evaluate<T>(expression: string, userGesture = false): Promise<T> {
      const id = ++sequence
      let timeout: ReturnType<typeof setTimeout> | undefined
      const result = new Promise<unknown>((resolve, reject) => {
        pending.set(id, { resolve, reject })
        timeout = setTimeout(() => {
          pending.delete(id)
          reject(Error('Native panel fixture evaluation timed out.'))
        }, 10000)
      })
      try {
        await cdp.send('Target.sendMessageToTarget', {
          sessionId,
          message: JSON.stringify({
            id,
            method: 'Runtime.evaluate',
            params: { expression, awaitPromise: true, returnByValue: true, userGesture },
          }),
        })
        return (await result) as T
      } finally {
        clearTimeout(timeout)
        pending.delete(id)
      }
    },
    async close() {
      cdp.off('Target.receivedMessageFromTarget', received)
      await cdp.send('Target.detachFromTarget', { sessionId })
    },
  }
}
