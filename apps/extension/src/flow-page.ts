import type { FlowPromptRequest, FlowPromptResult } from './flow-prompt-contract'
import type {
  ControlEvidence,
  FlowDiagnostic,
  FlowPickerResult,
  FlowPageRequest,
} from './flow-diagnostic'

// Chrome serializes this function. All runtime helpers intentionally live inside it.
// Fixed diagnostic/picker/prompt operations only: no caller selectors, scripts or URLs.
// Only explicit prompt-insert/verify operations receive the selected text; never credentials.
export async function runFlowPageTask(
  request: FlowPageRequest | FlowPromptRequest,
): Promise<FlowDiagnostic | FlowPickerResult | FlowPromptResult | { cancelled: true } | null> {
  const categories = [
    'prompt',
    'model',
    'aspect-ratio',
    'duration',
    'output-count',
    'generate',
    'download',
    'visible-video',
  ]
  if (
    !request ||
    ![
      'scan',
      'pick',
      'cancel',
      'prompt-check',
      'prompt-insert',
      'prompt-verify',
      'prompt-cancel',
    ].includes(request.action)
  )
    return null
  const keys =
    request.action === 'scan' || request.action === 'prompt-check'
      ? ['action']
      : request.action === 'prompt-insert'
        ? ['action', 'nonce', 'text', 'replace', 'deadline']
        : request.action === 'prompt-verify'
          ? ['action', 'nonce', 'text', 'deadline']
          : request.action === 'pick'
            ? ['action', 'nonce', 'category']
            : ['action', 'nonce']
  if (Object.keys(request).some((key) => !keys.includes(key))) return null
  if (
    request.action !== 'scan' &&
    request.action !== 'prompt-check' &&
    (typeof request.nonce !== 'string' || !/^[a-f0-9]{32}$/.test(request.nonce))
  )
    return null
  if (
    (request.action === 'prompt-insert' || request.action === 'prompt-verify') &&
    (typeof request.text !== 'string' ||
      !request.text.trim() ||
      request.text.length > 24000 ||
      Array.from(request.text).some((char) => {
        const code = char.charCodeAt(0)
        return code === 127 || (code < 32 && ![9, 10, 13].includes(code))
      }) ||
      (request.action === 'prompt-insert' && typeof request.replace !== 'boolean') ||
      !Number.isFinite(request.deadline))
  )
    return null
  if (request.action === 'pick' && !categories.includes(request.category)) return null
  function allowed(doc: Document) {
    try {
      const url = new URL(doc.defaultView!.location.href)
      return (
        url.protocol === 'https:' &&
        !url.port &&
        !url.username &&
        !url.password &&
        (url.hostname === 'flow.google.com' ||
          (url.hostname === 'labs.google' &&
            /^\/fx\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?tools\/flow(?:\/|$)/i.test(url.pathname)))
      )
    } catch {
      return false
    }
  }
  if (window.top !== window || !allowed(document)) return null
  const origin = location.origin as FlowDiagnostic['origin']
  const base = () => ({
    version: 2 as const,
    origin,
    createdAt: new Date().toISOString(),
    interfaceVerified: false as const,
    settingsVerified: false as const,
    generationObserved: false as const,
  })
  const memory = globalThis as typeof globalThis & {
    __contentStudioControlPicker?: { nonce: string; cancel: () => void; shield: HTMLElement }
    __contentStudioCancelledPickers?: string[]
    __contentStudioPrompt?: {
      nonce: string
      element: HTMLElement
      original: string
      intended: string
      url: string
      expires: number
    }
    __contentStudioCancelledPrompts?: string[]
  }
  if (request.action === 'cancel') {
    memory.__contentStudioCancelledPickers = [
      ...(memory.__contentStudioCancelledPickers ?? []).slice(-3),
      request.nonce,
    ]
    const nonce = request.nonce
    setTimeout(() => {
      memory.__contentStudioCancelledPickers =
        memory.__contentStudioCancelledPickers?.filter((item) => item !== nonce) ?? []
    }, 30000)
    if (memory.__contentStudioControlPicker?.nonce === nonce)
      memory.__contentStudioControlPicker.cancel()
    return { cancelled: true }
  }
  if (request.action === 'prompt-cancel') {
    const nonce = request.nonce
    memory.__contentStudioCancelledPrompts = [
      ...(memory.__contentStudioCancelledPrompts ?? []).slice(-3),
      nonce,
    ]
    if (memory.__contentStudioPrompt?.nonce === nonce) delete memory.__contentStudioPrompt
    setTimeout(() => {
      memory.__contentStudioCancelledPrompts =
        memory.__contentStudioCancelledPrompts?.filter((item) => item !== nonce) ?? []
    }, 5000)
    return { cancelled: true }
  }
  const selector =
    'textarea,input,select,button,a[href],a[download],video,iframe,[contenteditable],[role],[tabindex],summary'
  const roles = [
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
  ]
  const semantics: [RegExp, ControlEvidence['kind'], ControlEvidence['label']][] = [
    [
      /^(?:what (?:do you|would you like to) (?:want to )?create|vad vill du skapa|beskriv vad du vill skapa)[?!.…]*$|^(?:enter|write|ange|skriv)(?: a| en)? prompt[.!…]*$|^(?:(?:video|image|text) )?prompt$|^(?:describe|beskriv|skriv)(?: your| the| din| ditt| en)? (?:scene|video|idea|scen|idé|prompt)(?: here| här)?[.!…]*$/i,
      'prompt',
      'Prompt',
    ],
    [
      /^(?:(?:select|choose)(?: a)? model|välj modell|modellväljare)$|^(?:(?:video|bild)\s*)?(?:model|modell)(?: selection|val)?$|^(?:veo|omni|nano banana)(?:[\s\d.a-z-]*)$/i,
      'model',
      'Model',
    ],
    [
      /^(?:aspect ratio|orientation|bildförhållande|sidförhållande|bildformat|stående|liggande|portrait|landscape|9:16|16:9)$/i,
      'aspect-ratio',
      'Aspect ratio',
    ],
    [
      /^(?:duration|generation length|clip duration|längd|tidslängd|varaktighet|videolängd|klipplängd)(?: \((?:seconds|sekunder)\))?$|^\d{1,2}\s*(?:s|seconds|sekunder)$/i,
      'duration',
      'Duration',
    ],
    [
      /^(?:outputs|output count|number of outputs|outputs per prompt|resultat per prompt|utdata per prompt|utdata|antal utdata|antal resultat|utmatningar|antal videor)$|^\d{1,2}\s*(?:outputs?|results?|resultat)$/i,
      'output-count',
      'Output count',
    ],
    [
      /^(?:credit cost|generation cost|estimated credits|kreditkostnad|genereringskostnad|beräknade krediter|krediter)$/i,
      'credit-cost',
      'Credit cost',
    ],
    [
      /^(?:generate|generate video|generate a video|create video|generera|generera video|skapa video|skapa en video|skapa)$/i,
      'generate',
      'Generate',
    ],
    [
      /^(?:generation progress|generating|video generation progress|genererar|genereringsförlopp|genereringens förlopp)$/i,
      'generation-progress',
      'Generation progress',
    ],
    [
      /^(?:download|download video|download clip|ladda ned|ladda ner|ladda ned video|ladda ner video|hämta video)$/i,
      'download',
      'Download',
    ],
  ]
  function parent(element: Element): Element | null {
    const root = element.getRootNode()
    return (
      element.parentElement ??
      (root.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in root
        ? (root as ShadowRoot).host
        : null)
    )
  }
  function candidates(element: Element): [string | null, ControlEvidence['labelSource']][] {
    const list: [string | null, ControlEvidence['labelSource']][] = [
      [element.getAttribute('aria-label'), 'aria-label'],
    ]
    const ids = element.getAttribute('aria-labelledby')
    if (ids && ids.length <= 200)
      for (const id of ids.split(/\s+/).slice(0, 3)) {
        const root = element.getRootNode() as Document | ShadowRoot
        const label = 'getElementById' in root ? root.getElementById(id) : null
        if (label && label.childElementCount === 0 && label.textContent!.length <= 120)
          list.push([label.textContent, 'aria-labelledby'])
      }
    const labels = (element as HTMLInputElement).labels
    if (labels)
      for (const label of Array.from(labels).slice(0, 3)) {
        list.push([
          Array.from(label.childNodes)
            .filter((child) => child.nodeType === Node.TEXT_NODE)
            .slice(0, 8)
            .map((child) => (child.textContent ?? '').slice(0, 121))
            .join(' '),
          'label',
        ])
      }
    list.push(
      [element.getAttribute('placeholder'), 'placeholder'],
      [element.getAttribute('title'), 'title'],
    )
    // Never read editor text or whole-page text. Only short button/summary captions qualify.
    if (
      !(element as HTMLElement).isContentEditable &&
      element.matches(
        'button,a[download],summary,[role="button"],[role="combobox"],[role="menuitem"],[role="option"]',
      ) &&
      !element.querySelector('input,textarea,[contenteditable]') &&
      element.childNodes.length <= 8
    ) {
      const text = Array.from(element.childNodes)
        .map((child) =>
          child.nodeType === Node.TEXT_NODE ||
          (child.nodeType === Node.ELEMENT_NODE &&
            (child as Element).childElementCount === 0 &&
            (child as Element).matches('span'))
            ? (child.textContent ?? '').slice(0, 121)
            : '',
        )
        .join(' ')
      list.push([text, 'button-text'])
    }
    return list
  }
  function sensitive(element: Element) {
    if (
      element.localName === 'input' &&
      !['text', 'number', 'button', 'submit'].includes((element as HTMLInputElement).type)
    )
      return true
    return (
      /password|username|email|one-time-code|cc-|tel/i.test(
        element.getAttribute('autocomplete') ?? '',
      ) ||
      candidates(element).some(
        ([text]) =>
          !!text &&
          /@|account|google.?konto|profile|profil|lösenord|användarnamn|inlogg|logga in|sign in/i.test(
            text.slice(0, 200),
          ),
      )
    )
  }
  function visibility(element: Element): 'visible' | 'hidden' | 'offscreen' {
    let ancestor: Element | null = element
    for (let depth = 0; ancestor && depth < 60; depth++, ancestor = parent(ancestor)) {
      if (ancestor.matches('[hidden],[inert],[aria-hidden="true"]')) return 'hidden'
      const style = ancestor.ownerDocument.defaultView!.getComputedStyle(ancestor)
      if (style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) === 0)
        return 'hidden'
    }
    const rect = element.getBoundingClientRect(),
      view = element.ownerDocument.defaultView!
    if (!rect.width || !rect.height) return 'hidden'
    return rect.bottom <= 0 ||
      rect.right <= 0 ||
      rect.top >= view.innerHeight ||
      rect.left >= view.innerWidth
      ? 'offscreen'
      : 'visible'
  }
  function evidence(element: Element, shadowDepth: number, frameDepth: number): ControlEvidence {
    shadowDepth = 0
    for (let current: Element | null = element; current && shadowDepth < 6;) {
      const root = current.getRootNode()
      if (root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE || !('host' in root)) break
      shadowDepth++
      current = (root as ShadowRoot).host
    }
    const html = element as HTMLElement,
      tag = element.localName
    const type = tag === 'input' ? (element as HTMLInputElement).type : ''
    const editable =
      html.isContentEditable || tag === 'textarea' || (tag === 'input' && type === 'text')
    const controlType: ControlEvidence['controlType'] =
      tag === 'textarea'
        ? 'textarea'
        : html.isContentEditable
          ? 'contenteditable'
          : tag === 'input'
            ? type === 'number'
              ? 'input-number'
              : ['button', 'submit'].includes(type)
                ? 'button'
                : 'input-text'
            : tag === 'select'
              ? 'select'
              : tag === 'button' || tag === 'summary'
                ? 'button'
                : tag === 'a'
                  ? 'anchor'
                  : tag === 'video'
                    ? 'video'
                    : tag === 'iframe'
                      ? 'frame'
                      : 'custom-control'
    const names = candidates(element)
    let kind: ControlEvidence['kind'] =
      tag === 'video'
        ? 'visible-video'
        : editable && names.every(([text]) => !text?.trim())
          ? 'unlabelled-editor'
          : 'unknown'
    let label: ControlEvidence['label'] =
      kind === 'visible-video'
        ? 'Visible video'
        : kind === 'unlabelled-editor'
          ? 'Unlabelled editor'
          : 'Unknown'
    let labelSource: ControlEvidence['labelSource'] = 'none'
    if (tag !== 'video')
      for (const [text, source] of names) {
        if (!text || text.length > 120) continue
        const normalized = text
          .normalize('NFKC')
          .trim()
          .replace(/\s+/g, ' ')
          .replace(/[:：]$/, '')
        const match = semantics.find(([pattern]) => pattern.test(normalized))
        if (match) {
          kind = match[1]
          label = match[2]
          labelSource = source
          break
        }
      }
    const declared = (element.getAttribute('role') ?? '')
      .split(/\s+/)
      .find((role) => roles.includes(role))
    const role: ControlEvidence['role'] = declared
      ? (declared as ControlEvidence['role'])
      : editable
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
    const booleanAttribute = (name: string) =>
      element.getAttribute(name) === 'true'
        ? true
        : element.getAttribute(name) === 'false'
          ? false
          : null
    const contentEditable = element.getAttribute('contenteditable')
    const tags = [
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
    ]
    return {
      kind,
      role,
      controlType,
      label,
      labelSource,
      tag: tags.includes(tag)
        ? (tag as ControlEvidence['tag'])
        : tag.includes('-')
          ? 'custom-element'
          : 'other',
      enabled: !element.matches(':disabled,[aria-disabled="true"],[readonly]'),
      editable,
      contentEditable:
        contentEditable === null
          ? 'inherit'
          : ['true', 'false', 'plaintext-only'].includes(contentEditable)
            ? (contentEditable as ControlEvidence['contentEditable'])
            : contentEditable === ''
              ? 'true'
              : 'unknown',
      ariaMultiline: booleanAttribute('aria-multiline'),
      ariaExpanded: booleanAttribute('aria-expanded'),
      hasAriaControls: element.hasAttribute('aria-controls'),
      hasPopup: element.hasAttribute('aria-haspopup'),
      hasTestId: element.hasAttribute('data-testid') || element.hasAttribute('data-test'),
      hasAccessibleLabel: names.some(([text]) => !!text?.trim()),
      focusable: html.tabIndex >= 0,
      shadowDepth,
      frameDepth,
    }
  }
  function frameDocument(frame: HTMLIFrameElement): Document | null {
    try {
      const doc = frame.contentDocument
      return doc && allowed(doc) && doc.defaultView!.location.origin === origin ? doc : null
    } catch {
      return null
    }
  }
  if (
    request.action === 'prompt-check' ||
    request.action === 'prompt-insert' ||
    request.action === 'prompt-verify'
  ) {
    const result: FlowPromptResult = {
      version: 1,
      origin,
      status: 'not-found',
      candidates: 0,
      eligibleEditors: 0,
      otherEditors: 0,
      existingContent: false,
      immediateMatch: false,
      persistedMatch: false,
      submissionPerformed: false,
    }
    function locate() {
      // Independent of the generic diagnostic's structural walk and 40-control result cap.
      // Only the owner-observed main-frame/light-DOM editing host is supported for mutation.
      const nodes = document.querySelectorAll('[contenteditable],[role="textbox"],textarea')
      result.candidates = Math.min(129, nodes.length)
      result.eligibleEditors = 0
      result.otherEditors = 0
      if (nodes.length > 128) {
        result.status = 'scan-limit'
        return null
      }
      const eligible: HTMLElement[] = []
      for (const node of nodes) {
        const el = node as HTMLElement
        if (sensitive(el) || visibility(el) !== 'visible') continue
        if (!el.isContentEditable && !el.matches('textarea,input[type="text"],[role="textbox"]'))
          continue
        // Descendants inheriting editability are not independent editing hosts.
        if (el.isContentEditable && (parent(el) as HTMLElement | null)?.isContentEditable) continue
        const info = evidence(el, 0, 0)
        if (el.matches('input,textarea') && info.kind !== 'prompt' && info.hasAccessibleLabel)
          continue
        if (
          info.kind === 'prompt' &&
          info.role === 'textbox' &&
          info.tag === 'div' &&
          info.controlType === 'contenteditable' &&
          info.contentEditable === 'true' &&
          info.enabled &&
          info.editable &&
          !el.closest('[aria-disabled="true"],[aria-readonly="true"]') &&
          info.ariaMultiline === true &&
          info.labelSource === 'aria-label' &&
          info.shadowDepth === 0 &&
          info.frameDepth === 0
        )
          eligible.push(el)
        else result.otherEditors++
      }
      result.eligibleEditors = eligible.length
      if (eligible.length > 1 || (eligible.length && result.otherEditors)) {
        result.status = 'ambiguous'
        return null
      }
      if (!eligible.length) {
        result.status = result.otherEditors ? 'unsupported-editor' : 'not-found'
        return null
      }
      const el = eligible[0]!
      // Do not delete attachments, embedded controls or non-editable islands, even after consent.
      if (
        el.querySelector(
          'input,textarea,button,img,video,iframe,script,style,svg,[contenteditable="false"]',
        ) ||
        el.querySelectorAll('*').length > 512 ||
        (el.textContent?.length ?? 0) > 24000
      ) {
        result.status = 'unsupported-editor'
        return null
      }
      return el
    }
    const read = (el: HTMLElement) => el.innerText.replace(/\r\n?/g, '\n')
    if (memory.__contentStudioControlPicker) {
      result.status = 'picker-active'
      return result
    }
    const editor = locate()
    if (!editor) return result
    const original = read(editor)
    if (original.length > 24000) {
      result.status = 'unsupported-editor'
      return result
    }
    result.existingContent = original.length > 0 || (editor.textContent?.length ?? 0) > 0
    if (request.action === 'prompt-check') {
      result.status = 'ready'
      return result
    }
    const { nonce, deadline } = request
    const verifying = request.action === 'prompt-verify',
      replace = request.action === 'prompt-insert' && request.replace
    if (Date.now() >= deadline || deadline > Date.now() + 4000) {
      result.status = 'expired'
      return result
    }
    const intended = request.text.replace(/\r\n?/g, '\n'),
      url = location.href
    const release = () => {
      if (memory.__contentStudioPrompt?.nonce === nonce) delete memory.__contentStudioPrompt
    }
    if (memory.__contentStudioCancelledPrompts?.includes(nonce)) {
      result.status = 'cancelled'
      return result
    }
    const pending = memory.__contentStudioPrompt
    if (verifying) {
      memory.__contentStudioPrompt = {
        nonce,
        element: editor,
        original,
        intended,
        url,
        expires: Date.now() + 4000,
      }
    } else if (replace) {
      if (!pending || pending.nonce !== nonce || Date.now() >= pending.expires) {
        result.status = 'expired'
        release()
        return result
      }
      if (
        pending.element !== editor ||
        pending.url !== url ||
        pending.intended !== intended ||
        pending.original !== original
      ) {
        result.status = 'editor-changed'
        release()
        return result
      }
    } else {
      memory.__contentStudioPrompt = {
        nonce,
        element: editor,
        original,
        intended,
        url,
        expires: Date.now() + 30000,
      }
      // Timer captures only the nonce; prompt contents remain page-local and are never returned.
      setTimeout(() => {
        if (
          memory.__contentStudioPrompt?.nonce === nonce &&
          Date.now() >= memory.__contentStudioPrompt.expires
        )
          delete memory.__contentStudioPrompt
      }, 30000)
      if (result.existingContent && original !== intended) {
        result.status = 'confirmation-required'
        return result
      }
    }
    // Once consent is accepted, the short edit/verification deadline replaces the consent window.
    if (memory.__contentStudioPrompt?.nonce === nonce)
      memory.__contentStudioPrompt.expires = Date.now() + 4000
    setTimeout(() => {
      if (memory.__contentStudioPrompt?.nonce === nonce) delete memory.__contentStudioPrompt
    }, 4000)
    function current() {
      return (
        Date.now() < deadline &&
        allowed(document) &&
        location.href === url &&
        memory.__contentStudioPrompt?.nonce === nonce &&
        !memory.__contentStudioCancelledPrompts?.includes(nonce)
      )
    }
    function matches() {
      if (!current()) {
        result.status = 'cancelled'
        return false
      }
      const target = locate()
      if (!target || read(target) !== intended) {
        result.status = 'verification-failed'
        return false
      }
      return true
    }
    try {
      const alreadyPresent = original === intended
      if (verifying && !alreadyPresent) {
        result.status = 'verification-failed'
        return result
      }
      if (!alreadyPresent) {
        editor.focus({ preventScroll: true })
        if (
          !current() ||
          document.activeElement !== editor ||
          locate() !== editor ||
          read(editor) !== original
        ) {
          result.status = 'editor-changed'
          return result
        }
        const accepted = editor.dispatchEvent(
          new InputEvent('beforeinput', {
            inputType: 'insertText',
            data: intended,
            bubbles: true,
            composed: true,
            cancelable: true,
          }),
        )
        if (!accepted) {
          result.status = 'input-rejected'
          return result
        }
        // A beforeinput handler may re-render, change the text or navigate. Revalidate before writing.
        if (
          !current() ||
          locate() !== editor ||
          read(editor) !== original ||
          document.activeElement !== editor
        ) {
          result.status = 'editor-changed'
          return result
        }
        const range = document.createRange(),
          span = document.createElement('span')
        // A text node avoids HTML interpretation; pre-wrap preserves spaces, blank/trailing lines.
        span.style.whiteSpace = 'pre-wrap'
        span.append(document.createTextNode(intended))
        range.selectNodeContents(editor)
        range.deleteContents()
        range.insertNode(span)
        range.selectNodeContents(span)
        range.collapse(false)
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
        editor.dispatchEvent(
          new InputEvent('input', {
            inputType: 'insertText',
            data: intended,
            bubbles: true,
            composed: true,
          }),
        )
      }
      result.immediateMatch = matches()
      if (!result.immediateMatch) return result
      // Let ordinary blur handlers, rendering and delayed controlled-editor updates run.
      if (!verifying && document.activeElement === editor) editor.blur()
      for (const delay of [0, 250, 750]) {
        await new Promise<void>((resolve) => setTimeout(resolve, delay))
        if (!matches()) return result
      }
      result.persistedMatch = true
      result.status = verifying ? 'verified' : alreadyPresent ? 'already-present' : 'inserted'
      return result
    } catch {
      result.status = 'verification-failed'
      return result
    } finally {
      release()
    }
  }
  if (request.action === 'scan') {
    const report: FlowDiagnostic = {
      ...base(),
      scannedElements: 0,
      traversedElements: 0,
      truncated: false,
      limitsReached: [],
      unmatched: {
        textarea: 0,
        contenteditable: 0,
        'input-text': 0,
        'input-number': 0,
        select: 0,
        button: 0,
        anchor: 0,
        video: 0,
        frame: 0,
        'custom-control': 0,
      },
      excluded: { hidden: 0, offscreen: 0, sensitive: 0 },
      boundaries: {
        openShadowRoots: 0,
        sameOriginFrames: 0,
        inaccessibleFrames: 0,
        unsupportedFrames: 0,
      },
      visibleVideos: 0,
      controls: [],
    }
    const deadline = performance.now() + 100
    const roots: {
      root: Document | ShadowRoot
      shadowDepth: number
      frameDepth: number
      frame?: HTMLIFrameElement
    }[] = [{ root: document, shadowDepth: 0, frameDepth: 0 }]
    const mark = (limit: FlowDiagnostic['limitsReached'][number]) => {
      if (!report.limitsReached.includes(limit)) report.limitsReached.push(limit)
      report.truncated = true
    }
    // Discover bounded accessible roots independently of DOM captions; no frame src is read/exported.
    for (let index = 0; index < roots.length; index++) {
      const context = roots[index]!,
        walker = document.createTreeWalker(context.root, NodeFilter.SHOW_ELEMENT)
      let node = walker.nextNode()
      while (node) {
        if (report.traversedElements >= 1000) {
          mark('structure')
          break
        }
        if (performance.now() >= deadline) {
          mark('time')
          break
        }
        const element = node as Element
        report.traversedElements++
        node = walker.nextNode()
        if (
          element === memory.__contentStudioControlPicker?.shield ||
          memory.__contentStudioControlPicker?.shield.contains(element)
        )
          continue
        if (roots.length >= 32) {
          mark('roots')
          continue
        }
        if (element.shadowRoot) {
          if (context.shadowDepth >= 6) mark('depth')
          else {
            report.boundaries.openShadowRoots++
            roots.push({
              root: element.shadowRoot,
              shadowDepth: context.shadowDepth + 1,
              frameDepth: context.frameDepth,
            })
          }
        }
        if (element.localName === 'iframe') {
          if (visibility(element) !== 'visible') continue
          const doc = frameDocument(element as HTMLIFrameElement)
          if (!doc) report.boundaries.inaccessibleFrames++
          else if (context.frameDepth >= 3) {
            report.boundaries.unsupportedFrames++
            mark('depth')
          } else {
            report.boundaries.sameOriginFrames++
            roots.push({
              root: doc,
              shadowDepth: 0,
              frameDepth: context.frameDepth + 1,
              frame: element as HTMLIFrameElement,
            })
          }
        }
      }
    }
    const found: ControlEvidence[] = []
    // Non-video candidates first across all roots. Repeated videos only consume remaining budget.
    const visited = new Set<Element>()
    const passes = [
      'textarea,input,select,[contenteditable],[role="textbox"],[role="combobox"],[role="spinbutton"]',
      'button,summary,[role="button"],[role="menuitem"],[role="slider"]',
      selector.replace('video,', ''),
      'video',
    ]
    for (const pass of passes)
      for (const context of roots) {
        const videos = pass === 'video'
        if (context.frame && visibility(context.frame) !== 'visible') continue
        const elements = context.root.querySelectorAll(pass)
        for (let index = 0; index < elements.length; index++) {
          if (report.scannedElements >= 1000) {
            mark('candidates')
            break
          }
          if (performance.now() >= deadline) {
            mark('time')
            break
          }
          const element = elements[index]!
          if ((element.localName === 'video') !== videos || visited.has(element)) continue
          visited.add(element)
          if (
            element === memory.__contentStudioControlPicker?.shield ||
            memory.__contentStudioControlPicker?.shield.contains(element)
          )
            continue
          report.scannedElements++
          if (sensitive(element)) {
            report.excluded.sensitive++
            continue
          }
          const visible = visibility(element)
          if (visible !== 'visible') {
            report.excluded[visible]++
            continue
          }
          const result = evidence(element, context.shadowDepth, context.frameDepth)
          if (videos) report.visibleVideos++
          if (result.kind === 'unknown' || result.kind === 'unlabelled-editor')
            report.unmatched[result.controlType]++
          if (!videos || found.filter((control) => control.controlType === 'video').length < 4)
            found.push(result)
        }
      }
    found.sort((a, b) => {
      const rank = (item: ControlEvidence) =>
        item.controlType === 'video'
          ? 4
          : item.kind !== 'unknown' && item.kind !== 'unlabelled-editor'
            ? 0
            : item.editable
              ? 1
              : item.role !== 'unknown'
                ? 2
                : 3
      return rank(a) - rank(b)
    })
    if (found.length > 40) mark('controls')
    report.controls = found.slice(0, 40)
    return report
  }
  const category = request.category,
    nonce = request.nonce
  const cancelled = (): FlowPickerResult => ({
    ...base(),
    category,
    status: 'cancelled',
    boundary: 'none',
    evidence: null,
    ancestors: [],
  })
  if (memory.__contentStudioCancelledPickers?.includes(nonce)) return Promise.resolve(cancelled())
  memory.__contentStudioControlPicker?.cancel()
  return new Promise<FlowPickerResult>((resolve) => {
    const shield = document.createElement('div'),
      highlight = document.createElement('div'),
      notice = document.createElement('div')
    shield.setAttribute('data-content-studio-picker', 'active')
    shield.setAttribute('popover', 'manual')
    highlight.setAttribute('data-content-studio-highlight', '')
    shield.tabIndex = -1
    Object.assign(shield.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100vh',
      maxWidth: 'none',
      maxHeight: 'none',
      margin: '0',
      border: '0',
      padding: '0',
      zIndex: '2147483647',
      cursor: 'crosshair',
      background: 'transparent',
      pointerEvents: 'auto',
    })
    Object.assign(highlight.style, {
      position: 'fixed',
      border: '3px solid #1a9e70',
      boxSizing: 'border-box',
      pointerEvents: 'none',
      display: 'none',
    })
    Object.assign(notice.style, {
      position: 'fixed',
      top: '8px',
      left: '8px',
      maxWidth: '500px',
      padding: '12px',
      background: '#17201f',
      color: '#fff',
      font: '14px system-ui',
      pointerEvents: 'none',
    })
    notice.textContent = `Identify ${category}: point and click once. The click is blocked. Escape / Esc avbryter. Expires in 30 seconds.`
    shield.append(highlight, notice)
    // A normal z-index cannot cover native dialogs/popovers. Use Chrome's top layer,
    // inside an existing light-DOM modal so its inert boundary is preserved.
    ;(document.querySelector('dialog:modal') ?? document.documentElement).append(shield)
    try {
      shield.showPopover()
      shield.focus({ preventScroll: true })
      if (!shield.matches(':focus')) throw new Error('Unavailable focus boundary')
    } catch {
      shield.remove()
      resolve({ ...cancelled(), status: 'unavailable' })
      return
    }
    const deadline = Date.now() + 30000
    let done = false,
      cleaned = false,
      animation = 0
    let selection: {
      element: Element
      shadowDepth: number
      frameDepth: number
      offsetX: number
      offsetY: number
      boundary: FlowPickerResult['boundary']
    } | null = null
    function cleanup() {
      if (cleaned) return
      cleaned = true
      clearTimeout(timer)
      cancelAnimationFrame(animation)
      for (const name of events) window.removeEventListener(name, block, true)
      window.removeEventListener('keydown', keyboard, true)
      window.removeEventListener('keyup', suppress, true)
      window.removeEventListener('keypress', suppress, true)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pagehide', leave, true)
      window.removeEventListener('blur', blur, true)
      window.removeEventListener('pointercancel', leave, true)
      shield.remove()
      if (memory.__contentStudioControlPicker?.nonce === nonce)
        delete memory.__contentStudioControlPicker
    }
    function finish(result: FlowPickerResult, drain = false) {
      if (done) return
      done = true
      highlight.style.display = 'none'
      notice.textContent = 'Identification finished. No control was activated.'
      if (drain) setTimeout(cleanup, 500)
      else cleanup()
      resolve(result)
    }
    function suppress(event: Event) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    function hit(x: number, y: number) {
      shield.style.visibility = 'hidden'
      try {
        let root: Document | ShadowRoot = document,
          element = root.elementFromPoint(x, y)
        let shadowDepth = 0,
          frameDepth = 0,
          offsetX = 0,
          offsetY = 0
        let boundary: FlowPickerResult['boundary'] = 'none'
        for (let depth = 0; element && depth < 12; depth++) {
          if (element.shadowRoot) {
            if (shadowDepth >= 6) {
              boundary = 'depth-limit'
              break
            }
            const nested = element.shadowRoot.elementFromPoint(x, y)
            if (nested && nested !== element) {
              root = element.shadowRoot
              element = nested
              shadowDepth++
              continue
            }
          }
          if (element.localName === 'iframe') {
            if (frameDepth >= 3) {
              boundary = 'depth-limit'
              break
            }
            const frame = element as HTMLIFrameElement,
              doc = frameDocument(frame)
            if (!doc) {
              boundary = 'inaccessible-frame'
              break
            }
            const rect = frame.getBoundingClientRect()
            if (
              frame.ownerDocument.defaultView!.getComputedStyle(frame).transform !== 'none' ||
              Math.abs(rect.width - frame.offsetWidth) > 1
            ) {
              boundary = 'transformed-frame'
              break
            }
            const left = rect.left + frame.clientLeft,
              top = rect.top + frame.clientTop
            x -= left
            y -= top
            offsetX += left
            offsetY += top
            root = doc
            frameDepth++
            shadowDepth = 0
            element = root.elementFromPoint(x, y)
            continue
          }
          if (element.localName.includes('-') && !element.shadowRoot)
            boundary = 'none-or-closed-shadow'
          break
        }
        if (!element) return null
        // Prefer an actionable composed ancestor over a decorative icon/span.
        let target = element
        for (
          let current: Element | null = element, depth = 0;
          current && depth < 5;
          current = parent(current), depth++
        ) {
          if (
            current.matches(
              'textarea,input,select,button,video,[contenteditable],[role="textbox"],[role="button"],[role="combobox"],[role="spinbutton"],[tabindex]',
            )
          ) {
            target = current
            break
          }
        }
        return { element: target, shadowDepth, frameDepth, offsetX, offsetY, boundary }
      } finally {
        shield.style.visibility = 'visible'
      }
    }
    function update(x: number, y: number) {
      if (done) return
      if (Date.now() >= deadline || !allowed(document)) {
        finish({ ...cancelled(), status: 'expired' })
        return
      }
      selection = hit(x, y)
      if (!selection || visibility(selection.element) !== 'visible') {
        highlight.style.display = 'none'
        return
      }
      const rect = selection.element.getBoundingClientRect()
      Object.assign(highlight.style, {
        display: 'block',
        left: `${rect.left + selection.offsetX}px`,
        top: `${rect.top + selection.offsetY}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
      })
    }
    function move(event: Event) {
      suppress(event)
      if (done) return
      const pointer = event as PointerEvent
      cancelAnimationFrame(animation)
      animation = requestAnimationFrame(() => update(pointer.clientX, pointer.clientY))
    }
    function block(event: Event) {
      suppress(event)
      if (done || event.type !== 'click') return
      const pointer = event as MouseEvent
      update(pointer.clientX, pointer.clientY)
      if (done) return
      const picked = selection
      if (!picked) {
        finish({ ...cancelled(), status: 'unavailable' }, true)
        return
      }
      if (sensitive(picked.element)) {
        finish({ ...cancelled(), status: 'refused' }, true)
        return
      }
      const ancestors: ControlEvidence[] = []
      for (
        let element = parent(picked.element), index = 0;
        element && index < 4;
        element = parent(element), index++
      ) {
        if (sensitive(element)) break
        ancestors.push(evidence(element, picked.shadowDepth, picked.frameDepth))
      }
      finish(
        {
          ...base(),
          category,
          status: 'selected',
          boundary: picked.boundary,
          evidence: evidence(picked.element, picked.shadowDepth, picked.frameDepth),
          ancestors,
        },
        true,
      )
    }
    function keyboard(event: KeyboardEvent) {
      suppress(event)
      if (event.key === 'Escape') finish(cancelled())
    }
    function leave() {
      finish(cancelled())
    }
    function blur(event: Event) {
      if (event.target === window) leave()
    }
    const events = [
      'pointerdown',
      'pointerup',
      'mousedown',
      'mouseup',
      'click',
      'dblclick',
      'auxclick',
      'contextmenu',
      'touchstart',
      'touchend',
    ]
    for (const name of events)
      window.addEventListener(name, block, { capture: true, passive: false })
    window.addEventListener('pointermove', move, { capture: true, passive: false })
    window.addEventListener('keydown', keyboard, true)
    window.addEventListener('keyup', suppress, true)
    window.addEventListener('keypress', suppress, true)
    window.addEventListener('pagehide', leave, true)
    window.addEventListener('blur', blur, true)
    window.addEventListener('pointercancel', leave, true)
    const timer = setTimeout(() => finish({ ...cancelled(), status: 'expired' }), 30000)
    memory.__contentStudioControlPicker = {
      nonce: nonce,
      cancel: () => finish(cancelled()),
      shield,
    }
  })
}
