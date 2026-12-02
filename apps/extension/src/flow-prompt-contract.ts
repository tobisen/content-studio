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
const count = z.number().int().min(0).max(65536)
const textCountsSchema = z
  .object({
    characters: count,
    lines: z.number().int().min(0).max(65537),
    nonBreakingSpaces: count,
    invisibleCharacters: count,
  })
  .strict()
export const promptVerificationSchema = z
  .object({
    outcome: z.enum([
      'not-checked',
      'exact',
      'representation-equivalent',
      'mismatch',
      'unavailable',
    ]),
    expected: textCountsSchema.nullable(),
    observations: z
      .array(
        z
          .object({
            phase: z.enum(['immediate', 'after-ui-update', 'settled-250', 'settled-1000']),
            match: z.enum(['exact', 'representation-equivalent', 'mismatch', 'unavailable']),
            categories: z
              .array(
                z.enum([
                  'dom-line-break-serialization',
                  'paragraph-boundaries',
                  'non-breaking-spaces',
                  'unicode-canonical',
                  'line-endings',
                  'content-loss',
                  'content-added',
                  'content-changed',
                  'line-break-change',
                  'horizontal-whitespace-change',
                  'rendered-formatting-change',
                  'invisible-character-change',
                  'unsupported-structure',
                  'hidden-content',
                  'comparison-limit',
                  'editor-unavailable',
                  'context-changed',
                ]),
              )
              .max(18),
            textContent: textCountsSchema.nullable(),
            innerText: textCountsSchema.nullable(),
            logicalText: textCountsSchema.nullable(),
            structure: z
              .object({
                elements: count,
                textNodes: count,
                breaks: count,
                paragraphs: count,
                blocks: count,
                spans: count,
                emptyBlocks: count,
                hiddenTextNodes: count,
                nonEditableIslands: count,
                unsupportedNodes: count,
                preservingWhitespaceNodes: count,
                rootWhiteSpace: z.enum([
                  'normal',
                  'nowrap',
                  'pre',
                  'pre-wrap',
                  'pre-line',
                  'break-spaces',
                  'other',
                ]),
                nodeReplaced: z.boolean(),
                focused: z.boolean(),
                limitReached: z.boolean(),
              })
              .strict()
              .nullable(),
          })
          .strict(),
      )
      .max(4),
  })
  .strict()
  .refine((value) => {
    if (value.outcome === 'not-checked')
      return value.expected === null && value.observations.length === 0
    if (!value.expected || !value.observations.length) return false
    const last = value.observations.at(-1)!
    const phases = ['immediate', 'after-ui-update', 'settled-250', 'settled-1000']
    const harmless = [
      'dom-line-break-serialization',
      'paragraph-boundaries',
      'non-breaking-spaces',
      'unicode-canonical',
      'line-endings',
    ]
    if (value.observations.some((item, index) => item.phase !== phases[index])) return false
    if (
      value.observations.some((item) => {
        if (item.match === 'mismatch' || item.match === 'unavailable')
          return !item.categories.length
        if (
          !item.textContent ||
          !item.innerText ||
          !item.logicalText ||
          !item.structure ||
          item.structure.limitReached ||
          item.structure.hiddenTextNodes ||
          item.structure.nonEditableIslands ||
          item.structure.unsupportedNodes ||
          item.categories.some((category) => !harmless.includes(category))
        )
          return true
        return (
          item.match === 'exact' &&
          (item.logicalText.characters !== value.expected!.characters ||
            item.logicalText.lines !== value.expected!.lines ||
            item.innerText.characters !== value.expected!.characters ||
            item.innerText.lines !== value.expected!.lines)
        )
      })
    )
      return false
    if (value.outcome === 'mismatch' || value.outcome === 'unavailable')
      return last.match === value.outcome
    return (
      value.observations.every(
        (item) => item.match === 'exact' || item.match === 'representation-equivalent',
      ) &&
      (value.outcome === 'exact'
        ? value.observations.every((item) => item.match === 'exact')
        : value.observations.some((item) => item.match === 'representation-equivalent'))
    )
  })
export const promptVerificationExportSchema = z
  .object({ version: z.literal(1), verification: promptVerificationSchema })
  .strict()
export type PromptVerification = z.infer<typeof promptVerificationSchema>
export type PromptObservation = PromptVerification['observations'][number]

export const flowPromptResultSchema = z
  .object({
    version: z.literal(2),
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
    verification: promptVerificationSchema,
  })
  .strict()
  .refine(
    (result) =>
      !['inserted', 'already-present', 'verified'].includes(result.status) ||
      (result.immediateMatch &&
        result.persistedMatch &&
        result.eligibleEditors === 1 &&
        result.otherEditors === 0 &&
        result.verification.observations.length === 4 &&
        ['exact', 'representation-equivalent'].includes(result.verification.outcome)),
  )
export type FlowPromptResult = z.infer<typeof flowPromptResultSchema>
export type FlowPromptRequest =
  | { action: 'prompt-check' }
  | { action: 'prompt-insert'; nonce: string; text: string; replace: boolean; deadline: number }
  | { action: 'prompt-verify'; nonce: string; text: string; deadline: number }
  | { action: 'prompt-cancel'; nonce: string }

export function promptResultMessage(result: FlowPromptResult) {
  if (result.persistedMatch && result.verification.outcome === 'representation-equivalent') {
    const action =
      result.status === 'inserted'
        ? 'Prompt inserted.'
        : result.status === 'already-present'
          ? 'Prompt already present; no replacement was needed.'
          : 'Prompt verification passed; no editing was performed.'
    return `${action} Harmless representation differences verified; text and intentional line breaks are preserved.`
  }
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
      'Prompt verification failed after UI updates. Inspect the sanitized comparison details and Flow text; no retry was made. Clipboard fallback remains available.',
    'picker-active': 'Control identification is still active. Cancel it before inserting a prompt.',
  }
  return messages[result.status]
}
