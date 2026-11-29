import { z } from 'zod'

export const flowPromptTextSchema = z
  .string()
  .min(1)
  .max(24000)
  .refine(
    (text) =>
      !!text.trim() &&
      !Array.from(text).some((char) => {
        const code = char.charCodeAt(0)
        return code === 127 || (code < 32 && ![9, 10, 13].includes(code))
      }),
  )
export const flowPromptResultSchema = z
  .object({
    version: z.literal(1),
    origin: z.enum(['https://flow.google.com', 'https://labs.google']),
    status: z.enum([
      'ready',
      'inserted',
      'already-present',
      'verified',
      'confirmation-required',
      'not-found',
      'ambiguous',
      'scan-limit',
      'unsupported-editor',
      'editor-changed',
      'expired',
      'cancelled',
      'input-rejected',
      'verification-failed',
      'picker-active',
    ]),
    candidates: z.number().int().min(0).max(129),
    eligibleEditors: z.number().int().min(0).max(128),
    otherEditors: z.number().int().min(0).max(128),
    existingContent: z.boolean(),
    immediateMatch: z.boolean(),
    persistedMatch: z.boolean(),
    submissionPerformed: z.literal(false),
  })
  .strict()
  .refine(
    (result) =>
      !['inserted', 'already-present', 'verified'].includes(result.status) ||
      (result.immediateMatch &&
        result.persistedMatch &&
        result.eligibleEditors === 1 &&
        result.otherEditors === 0),
  )
export type FlowPromptResult = z.infer<typeof flowPromptResultSchema>
export type FlowPromptRequest =
  | { action: 'prompt-check' }
  | { action: 'prompt-insert'; nonce: string; text: string; replace: boolean; deadline: number }
  | { action: 'prompt-verify'; nonce: string; text: string; deadline: number }
  | { action: 'prompt-cancel'; nonce: string }

export function promptResultMessage(result: FlowPromptResult) {
  const messages: Record<FlowPromptResult['status'], string> = {
    verified: 'Prompt verification passed after current UI updates. No editing was performed.',
    ready: 'One eligible prompt editor found. Input behavior has not been tested.',
    inserted: 'Prompt inserted. Read-back matched immediately and after focus/render checks.',
    'already-present':
      'The intended prompt is already present and passed persistence checks. No replacement was needed.',
    'confirmation-required':
      'Flow contains an existing prompt. Replace it only after reviewing the selected production and scene.',
    'not-found':
      'No eligible visible prompt editor was found. Open the prompt area and use Copy video prompt if needed.',
    ambiguous:
      'More than one possible editor is visible. Nothing was replaced; close other editors or use clipboard.',
    'scan-limit':
      'The prompt-only candidate limit was reached. Uniqueness cannot be established; use clipboard.',
    'unsupported-editor':
      'The visible editor differs from the owner-observed supported structure or contains non-text controls. Use clipboard.',
    'editor-changed':
      'The editor, content or page changed. Nothing further was replaced; inspect Flow before trying again.',
    expired: 'Replacement confirmation expired. Check Flow and start again explicitly.',
    cancelled:
      'Insertion was cancelled. Text may already have changed; inspect Flow before trying again.',
    'input-rejected':
      'Flow declined the standard editing event. Inspect the editor and use clipboard; no retry was made.',
    'verification-failed':
      'The prompt did not remain an exact match after UI updates. Inspect Flow and use clipboard; no retry was made.',
    'picker-active': 'Control identification is still active. Cancel it before inserting a prompt.',
  }
  return messages[result.status]
}
