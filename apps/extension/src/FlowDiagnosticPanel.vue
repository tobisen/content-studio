<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { FlowDiagnostics } from './flow-session'
import { flowDiagnosticSchema } from './flow-diagnostic'
import type { FlowDiagnostic } from './flow-diagnostic'
import { safeFlowError } from './flow-access'
const props = defineProps<{ enabled: boolean; scopeKey: string }>()
const session = new FlowDiagnostics(),
  report = ref<FlowDiagnostic | null>(null),
  busy = ref(false),
  error = ref('')
let expiry: ReturnType<typeof setTimeout> | undefined
function reset() {
  session.cancel()
  report.value = null
  clearTimeout(expiry)
  error.value = ''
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
  if (text.length > 20000) {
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
      Run once on the visible Flow tab. Only relevant control types, roles and recognized labels are
      returned. Prompt contents, account details, values, media URLs and network traffic are
      excluded.
    </p>
    <button class="secondary" :disabled="!enabled || busy" @click="inspect">
      {{ busy ? 'Inspecting visible controls…' : 'Inspect visible Flow controls' }}
    </button>
    <p v-if="error" role="status">{{ error }}</p>
    <template v-if="report">
      <p>
        Diagnostic only · interface and settings remain unverified.
        {{ report.controls.length }} relevant controls; {{ report.scannedElements }} elements
        scanned{{ report.truncated ? ' · scan limit reached' : '' }}.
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
