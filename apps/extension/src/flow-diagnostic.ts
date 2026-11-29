import { z } from 'zod'
const count = z.number().int().min(0).max(1000)
export const controlCategorySchema = z.enum([
  'prompt',
  'model',
  'aspect-ratio',
  'duration',
  'output-count',
  'generate',
  'download',
  'visible-video',
])
export type ControlCategory = z.infer<typeof controlCategorySchema>
export const controlEvidenceSchema = z
  .object({
    kind: z.enum([
      'prompt',
      'unlabelled-editor',
      'model',
      'aspect-ratio',
      'duration',
      'output-count',
      'credit-cost',
      'generate',
      'generation-progress',
      'download',
      'visible-video',
      'unknown',
    ]),
    role: z.enum([
      'textbox',
      'button',
      'combobox',
      'spinbutton',
      'progressbar',
      'link',
      'video',
      'slider',
      'menuitem',
      'option',
      'listbox',
      'radio',
      'tab',
      'group',
      'none',
      'unknown',
    ]),
    tag: z.enum([
      'textarea',
      'input',
      'select',
      'button',
      'a',
      'video',
      'iframe',
      'div',
      'span',
      'label',
      'p',
      'form',
      'section',
      'nav',
      'header',
      'main',
      'svg',
      'path',
      'custom-element',
      'other',
    ]),
    controlType: z.enum([
      'textarea',
      'contenteditable',
      'input-text',
      'input-number',
      'select',
      'button',
      'anchor',
      'video',
      'frame',
      'custom-control',
    ]),
    label: z.enum([
      'Prompt',
      'Model',
      'Aspect ratio',
      'Duration',
      'Output count',
      'Credit cost',
      'Generate',
      'Generation progress',
      'Download',
      'Unlabelled editor',
      'Visible video',
      'Unknown',
    ]),
    labelSource: z.enum([
      'aria-label',
      'aria-labelledby',
      'label',
      'placeholder',
      'button-text',
      'title',
      'none',
    ]),
    enabled: z.boolean(),
    editable: z.boolean(),
    contentEditable: z.enum(['true', 'plaintext-only', 'false', 'inherit', 'unknown']),
    ariaMultiline: z.boolean().nullable(),
    ariaExpanded: z.boolean().nullable(),
    hasAriaControls: z.boolean(),
    hasPopup: z.boolean(),
    hasTestId: z.boolean(),
    hasAccessibleLabel: z.boolean(),
    focusable: z.boolean(),
    shadowDepth: z.number().int().min(0).max(6),
    frameDepth: z.number().int().min(0).max(3),
  })
  .strict()
export type ControlEvidence = z.infer<typeof controlEvidenceSchema>
const base = {
  version: z.literal(2),
  origin: z.enum(['https://flow.google.com', 'https://labs.google']),
  createdAt: z.string().datetime(),
  interfaceVerified: z.literal(false),
  settingsVerified: z.literal(false),
  generationObserved: z.literal(false),
}
export const flowDiagnosticSchema = z
  .object({
    ...base,
    scannedElements: count,
    traversedElements: count,
    truncated: z.boolean(),
    limitsReached: z
      .array(z.enum(['candidates', 'structure', 'time', 'controls', 'roots', 'depth']))
      .max(6),
    unmatched: z
      .object({
        textarea: count,
        contenteditable: count,
        'input-text': count,
        'input-number': count,
        select: count,
        button: count,
        anchor: count,
        video: count,
        frame: count,
        'custom-control': count,
      })
      .strict(),
    excluded: z.object({ hidden: count, offscreen: count, sensitive: count }).strict(),
    boundaries: z
      .object({
        openShadowRoots: count,
        sameOriginFrames: count,
        inaccessibleFrames: count,
        unsupportedFrames: count,
      })
      .strict(),
    visibleVideos: count,
    controls: z.array(controlEvidenceSchema).max(40),
  })
  .strict()
export type FlowDiagnostic = z.infer<typeof flowDiagnosticSchema>
export const flowPickerSchema = z
  .object({
    ...base,
    category: controlCategorySchema,
    status: z.enum(['selected', 'cancelled', 'expired', 'refused', 'unavailable']),
    boundary: z.enum([
      'none',
      'inaccessible-frame',
      'depth-limit',
      'transformed-frame',
      'none-or-closed-shadow',
    ]),
    evidence: controlEvidenceSchema.nullable(),
    ancestors: z.array(controlEvidenceSchema).max(4),
  })
  .strict()
export type FlowPickerResult = z.infer<typeof flowPickerSchema>
export type FlowPageRequest =
  | { action: 'scan' }
  | { action: 'pick'; nonce: string; category: ControlCategory }
  | { action: 'cancel'; nonce: string }
export { runFlowPageTask as collectFlowDiagnostic } from './flow-page'
