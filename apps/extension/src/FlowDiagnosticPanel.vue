<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { FlowDiagnostics } from './flow-session'
import { flowDiagnosticSchema, flowPickerSchema } from './flow-diagnostic'
import type { FlowDiagnostic, FlowPickerResult, ControlCategory } from './flow-diagnostic'
import { safeFlowError } from './flow-access'
const props = defineProps<{ enabled: boolean; scopeKey: string }>()
const session = new FlowDiagnostics(),
  report = ref<FlowDiagnostic | null>(null),
  selection = ref<FlowPickerResult | null>(null),
  category = ref<ControlCategory>('prompt'),
  picking = ref(false),
  busy = ref(false),
  error = ref('')
let expiry: ReturnType<typeof setTimeout> | undefined
function reset() {
  session.cancel()
  report.value = null
  selection.value = null
  clearTimeout(expiry)
  error.value = ''
}
const categories: { value: ControlCategory; label: string }[] = [
  { value: 'prompt', label: 'Prompt editor' },
  { value: 'model', label: 'Model selector' },
  { value: 'aspect-ratio', label: 'Aspect ratio' },
  { value: 'duration', label: 'Duration' },
  { value: 'output-count', label: 'Output count' },
  { value: 'generate', label: 'Generate button' },
  { value: 'download', label: 'Download button' },
  { value: 'visible-video', label: 'Generated video' },
]
async function identify() {
  if (!props.enabled || busy.value) return
  reset()
  busy.value = true
  picking.value = true
  try {
    const result = await session.identify(category.value)
    if (props.enabled) {
      selection.value = result
      expiry = setTimeout(reset, 120000)
    }
  } catch (cause) {
    error.value = safeFlowError(cause)
  } finally {
    busy.value = false
    picking.value = false
  }
}
function cancelPicker() {
  reset()
  picking.value = false
}
function exportSelection() {
  if (!props.enabled || !selection.value || selection.value.status !== 'selected') return
  if (Date.now() - Date.parse(selection.value.createdAt) >= 120000) {
    reset()
    return
  }
  const text = JSON.stringify(flowPickerSchema.parse(selection.value), null, 2)
  if (text.length > 50000) {
    error.value = 'Structural report exceeded the export limit.'
    return
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })),
    anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `flow-control-${selection.value.category}.json`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function inspect() {
  if (!props.enabled || busy.value) return
  reset()
  busy.value = true
  try {
    const result = await session.inspect()
    if (props.enabled) {
      report.value = result
      expiry = setTimeout(() => {
        reset()
        error.value = 'Diagnostic expired. Run it again explicitly if needed.'
      }, 120000)
    }
  } catch (cause) {
    error.value = safeFlowError(cause)
  } finally {
    busy.value = false
  }
}
function exportReport() {
  if (!props.enabled || !report.value) return
  if (Date.now() - Date.parse(report.value.createdAt) >= 120000) {
    reset()
    error.value = 'Diagnostic expired. Run it again explicitly if needed.'
    return
  }
  const text = JSON.stringify(flowDiagnosticSchema.parse(report.value), null, 2)
  if (text.length > 50000) {
    error.value = 'Diagnostic exceeded the export limit.'
    return
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })),
    anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'flow-ui-diagnostic.json'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function tabChanged() {
  reset()
}
function tabUpdated(tabId: number, change: chrome.tabs.OnUpdatedInfo) {
  if (tabId === session.tabId && (change.status === 'loading' || change.url !== undefined)) reset()
}
chrome.tabs.onActivated.addListener(tabChanged)
chrome.tabs.onUpdated.addListener(tabUpdated)
chrome.permissions.onRemoved.addListener(tabChanged)
watch(() => [props.enabled, props.scopeKey], reset)
onUnmounted(() => {
  reset()
  chrome.tabs.onActivated.removeListener(tabChanged)
  chrome.tabs.onUpdated.removeListener(tabUpdated)
  chrome.permissions.onRemoved.removeListener(tabChanged)
})
</script>

<template>
  <details class="diagnostic">
    <summary>Inspect Flow interface safely</summary>
    <p>
      Run once on the visible Flow tab. Only sanitized structural evidence and canonical labels are
      returned; unknown controls stay unknown. Prompt contents, account details, values, media URLs
      and network traffic are excluded.
    </p>
    <button class="secondary" :disabled="!enabled || busy" @click="inspect">
      {{ busy && !picking ? 'Inspecting visible controls…' : 'Inspect visible Flow controls' }}
    </button>
    <p v-if="error" role="status">{{ error }}</p>
    <p class="muted">
      Experimental picker: unavailable in the owner's live Flow interface. Offline fixture success
      does not verify live compatibility. Prompt insertion uses independent semantic recognition.
    </p>
    <label>
      Control category
      <select v-model="category" aria-label="Control category" :disabled="busy">
        <option v-for="item in categories" :key="item.value" :value="item.value">
          {{ item.label }}
        </option>
      </select>
    </label>
    <button class="secondary" :disabled="!enabled || busy" @click="identify">
      Identify Flow control
    </button>
    <button v-if="picking" class="secondary" @click="cancelPicker">Cancel identification</button>
    <p v-if="picking" role="status">
      Point at the visible control in Flow, then click once. The identification click is blocked.
      Escape cancels; the picker expires after 30 seconds.
    </p>
    <template v-if="selection">
      <p role="status">
        Identification: {{ selection.status }} · owner category {{ selection.category }} · boundary
        {{ selection.boundary }}. This does not verify the control or enable actions.
      </p>
      <p v-if="selection.evidence">
        {{ selection.evidence.tag }} · {{ selection.evidence.role }} ·
        {{ selection.evidence.controlType }} · {{ selection.evidence.label }} · editable
        {{ selection.evidence.editable }} · open shadow depth {{ selection.evidence.shadowDepth }} ·
        frame depth {{ selection.evidence.frameDepth }}
      </p>
      <button v-if="selection.status === 'selected'" class="secondary" @click="exportSelection">
        Export selected control
      </button>
    </template>
    <template v-if="report">
      <p>
        Diagnostic only · interface and settings remain unverified.
        {{ report.controls.length }} relevant controls; {{ report.scannedElements }} elements
        scanned{{ report.truncated ? ' · scan limit reached' : '' }}.
      </p>
      <p>
        Visible videos: {{ report.visibleVideos }} (up to four samples). Interactive candidates
        inspected: {{ report.scannedElements }}; structure nodes: {{ report.traversedElements }}.
        Limits: {{ report.limitsReached.join(', ') || 'none' }}.
      </p>
      <p>
        Unmatched interactive types:
        {{
          Object.entries(report.unmatched)
            .filter(([, count]) => count)
            .map(([kind, count]) => `${kind}: ${count}`)
            .join(', ') || 'none'
        }}.
      </p>
      <p>
        Excluded: {{ report.excluded.hidden }} hidden, {{ report.excluded.offscreen }} outside
        viewport, {{ report.excluded.sensitive }} sensitive. Open shadow roots:
        {{ report.boundaries.openShadowRoots }}; same-origin frames:
        {{ report.boundaries.sameOriginFrames }}; inaccessible frames:
        {{ report.boundaries.inaccessibleFrames }}.
      </p>
      <p v-if="!report.controls.length">
        Unsupported Flow interface or no relevant controls visible. Open the prompt/settings area
        manually and inspect again.
      </p>
      <ul class="takes">
        <li v-for="(control, index) in report.controls" :key="index">
          <strong>{{ control.label }}</strong>
          <span>
            {{ control.role }} · {{ control.controlType }} · {{ control.labelSource }} ·
            {{ control.enabled ? 'enabled' : 'disabled' }}
          </span>
        </li>
      </ul>
      <button class="secondary" @click="exportReport">Export sanitized diagnostic</button>
      <button class="secondary" @click="reset">Clear diagnostic</button>
      <p class="muted">
        Export is optional and contains canonical labels, not raw page text. No insertion, clicks,
        setting changes or generation occur. Report clears on context change or after two minutes.
      </p>
    </template>
  </details>
</template>
