/** Future durable worker contract. No polling, provider calls, or queue starts in P0.3. */
export interface JobEnvelope<T = unknown> {
  id: string
  channelId: string
  kind: string
  payload: T
  idempotencyKey: string
  attempt: number
  maxAttempts: number
}
export type JobState = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'
export interface JobHandler<T> {
  kind: string
  execute(job: JobEnvelope<T>, signal: AbortSignal): Promise<void>
}
