import { z } from 'zod'

export const flowDiagnosticSchema = z
  .object({
    version: z.literal(1),
    origin: z.enum(['https://flow.google.com', 'https://labs.google']),
    createdAt: z.string().datetime(),
    interfaceVerified: z.literal(false),
    settingsVerified: z.literal(false),
    generationObserved: z.literal(false),
    scannedElements: z.number().int().min(0).max(1000),
    truncated: z.boolean(),
    controls: z
      .array(
        z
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
            ]),
            role: z.enum([
              'textbox',
              'button',
              'combobox',
              'spinbutton',
              'progressbar',
              'link',
              'video',
              'unknown',
            ]),
            controlType: z.enum([
              'textarea',
              'contenteditable',
              'input-text',
              'select',
              'input-number',
              'button',
              'anchor',
              'video',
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
            ]),
            labelSource: z.enum([
              'aria-label',
              'aria-labelledby',
              'label',
              'placeholder',
              'button-text',
              'none',
            ]),
            enabled: z.boolean(),
          })
          .strict(),
      )
      .max(40),
  })
  .strict()
export type FlowDiagnostic = z.infer<typeof flowDiagnosticSchema>

// Self-contained because Chrome serializes this function into an isolated world.
// Generic semantic discovery, not selectors claimed to match the live Flow editor.
// No values, editor contents, DOM IDs/classes, URLs, attributes or raw labels are returned.
export function collectFlowDiagnostic(): FlowDiagnostic | null {
  const url = new URL(location.href)
  if (
    window.top !== window ||
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    !(
      url.hostname === 'flow.google.com' ||
      (url.hostname === 'labs.google' &&
        /^\/fx\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?tools\/flow(?:\/|$)/i.test(url.pathname))
    )
  )
    return null
  const report: FlowDiagnostic = {
    version: 1,
    origin: url.origin as FlowDiagnostic['origin'],
    createdAt: new Date().toISOString(),
    interfaceVerified: false,
    settingsVerified: false,
    generationObserved: false,
    scannedElements: 0,
    truncated: false,
    controls: [],
  }
  if (!document.body) return report
  const deadline = performance.now() + 100
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT)
  const semantics: [
    RegExp,
    FlowDiagnostic['controls'][number]['kind'],
    FlowDiagnostic['controls'][number]['label'],
  ][] = [
    [
      /^(?:video |image |text )?prompt$|^describe (?:your |the )?(?:scene|video|idea)(?: here)?[.!…]*$/i,
      'prompt',
      'Prompt',
    ],
    [/^(?:video )?model(?: selection)?$/i, 'model', 'Model'],
    [/^(?:aspect ratio|orientation)$/i, 'aspect-ratio', 'Aspect ratio'],
    [/^(?:duration|generation length|clip duration)(?: \(seconds\))?$/i, 'duration', 'Duration'],
    [/^(?:outputs|output count|number of outputs)$/i, 'output-count', 'Output count'],
    [/^(?:credit cost|generation cost|estimated credits)$/i, 'credit-cost', 'Credit cost'],
    [/^(?:generate|generate video|create video)$/i, 'generate', 'Generate'],
    [
      /^(?:generation progress|generating|video generation progress)$/i,
      'generation-progress',
      'Generation progress',
    ],
    [/^(?:download|download video|download clip)$/i, 'download', 'Download'],
  ]
  let node = walker.nextNode()
  while (node) {
    if (
      report.scannedElements >= 1000 ||
      report.controls.length >= 40 ||
      performance.now() >= deadline
    ) {
      report.truncated = true
      break
    }
    report.scannedElements++
    const element = node as HTMLElement
    node = walker.nextNode()
    if (
      !element.matches(
        'textarea,input,select,button,a[download],video,[contenteditable="true"],[contenteditable="plaintext-only"],[role="textbox"],[role="combobox"],[role="spinbutton"],[role="progressbar"],[role="button"]',
      )
    )
      continue
    if (
      element.closest(
        'nav,header,[role="navigation"],[role="banner"],[hidden],[inert],[aria-hidden="true"]',
      )
    )
      continue
    if (element instanceof HTMLInputElement && !['text', 'number'].includes(element.type)) continue
    if (
      /password|username|email|tel|one-time-code|cc-/i.test(
        element.getAttribute('autocomplete') ?? '',
      )
    )
      continue
    const bounds = element.getBoundingClientRect(),
      style = getComputedStyle(element)
    if (
      !bounds.width ||
      !bounds.height ||
      bounds.bottom <= 0 ||
      bounds.right <= 0 ||
      bounds.top >= innerHeight ||
      bounds.left >= innerWidth ||
      style.display === 'none' ||
      style.visibility !== 'visible' ||
      Number(style.opacity) === 0
    )
      continue
    // Only recognized static labels survive. Arbitrary labels/account names are discarded.
    const candidates: [string | null, FlowDiagnostic['controls'][number]['labelSource']][] = [
      [element.getAttribute('aria-label'), 'aria-label'],
    ]
    const labelledBy = element.getAttribute('aria-labelledby')
    if (labelledBy && labelledBy.length <= 200) {
      for (const id of labelledBy.split(/\s+/).slice(0, 3)) {
        const label = document.getElementById(id)
        if (label?.matches('label,span') && label.childElementCount === 0)
          candidates.push([label.textContent, 'aria-labelledby'])
      }
    }
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement
    )
      for (const label of Array.from(element.labels ?? []).slice(0, 3)) {
        // Exclude nested values/options/editor contents from an implicit label.
        candidates.push([
          Array.from(label.childNodes)
            .filter((child) => child.nodeType === Node.TEXT_NODE)
            .map((child) => child.textContent ?? '')
            .join(' '),
          'label',
        ])
      }
    candidates.push([element.getAttribute('placeholder'), 'placeholder'])
    if (
      element.matches('button,a[download],[role="button"]') &&
      !element.querySelector('input,textarea,[contenteditable]')
    )
      candidates.push([element.textContent, 'button-text'])
    let match: (typeof semantics)[number] | undefined,
      source: FlowDiagnostic['controls'][number]['labelSource'] = 'none'
    for (const [text, labelSource] of candidates) {
      if (!text || text.length > 120) continue
      const normalized = text.trim().replace(/\s+/g, ' ')
      match = semantics.find(([pattern]) => pattern.test(normalized))
      if (match) {
        source = labelSource
        break
      }
    }
    const editable = element.matches(
      'textarea,[contenteditable="true"],[contenteditable="plaintext-only"],[role="textbox"]',
    )
    const unlabelled = editable && candidates.every(([text]) => !text?.trim())
    if (!match && !unlabelled && !(element instanceof HTMLVideoElement)) continue
    const kind = match?.[1] ?? (unlabelled ? 'unlabelled-editor' : 'visible-video')
    const label = match?.[2] ?? (unlabelled ? 'Unlabelled editor' : 'Visible video')
    const controlType =
      element instanceof HTMLTextAreaElement
        ? 'textarea'
        : element.isContentEditable
          ? 'contenteditable'
          : element instanceof HTMLSelectElement
            ? 'select'
            : element instanceof HTMLInputElement
              ? element.type === 'number'
                ? 'input-number'
                : 'input-text'
              : element instanceof HTMLButtonElement
                ? 'button'
                : element instanceof HTMLAnchorElement
                  ? 'anchor'
                  : element instanceof HTMLVideoElement
                    ? 'video'
                    : 'custom-control'
    const declaredRole = element.getAttribute('role')
    const role = [
      'textbox',
      'button',
      'combobox',
      'spinbutton',
      'progressbar',
      'link',
      'video',
    ].includes(declaredRole ?? '')
      ? (declaredRole as FlowDiagnostic['controls'][number]['role'])
      : editable || controlType === 'input-text'
        ? 'textbox'
        : controlType === 'button'
          ? 'button'
          : controlType === 'select'
            ? 'combobox'
            : controlType === 'input-number'
              ? 'spinbutton'
              : controlType === 'anchor'
                ? 'link'
                : controlType === 'video'
                  ? 'video'
                  : 'unknown'
    report.controls.push({
      kind,
      role,
      controlType,
      label,
      labelSource: source,
      enabled: !element.matches(':disabled,[aria-disabled="true"],[readonly]'),
    })
  }
  return report
}
