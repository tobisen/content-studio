<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { flowHostPermission, grantFlowAccess, safeFlowError } from './flow-access'
import { inspectFlowTab } from './flow'
const granted = ref(false),
  busy = ref(false),
  status = ref('')
async function refresh() {
  granted.value = await chrome.permissions
    .contains({ origins: [flowHostPermission] })
    .catch(() => false)
}
async function grant() {
  if (busy.value) return
  busy.value = true
  status.value = ''
  try {
    await grantFlowAccess()
    await refresh()
    status.value = await inspectFlowTab()
  } catch (cause) {
    status.value = safeFlowError(cause)
  } finally {
    busy.value = false
  }
}
async function revoke() {
  if (busy.value) return
  busy.value = true
  try {
    await chrome.permissions.remove({ origins: [flowHostPermission] })
    await refresh()
    status.value =
      'Saved Flow access removed. Temporary toolbar access can remain until that tab leaves the origin or closes.'
  } catch {
    status.value = 'Chrome could not remove saved access. Use the extension site-access settings.'
  } finally {
    busy.value = false
  }
}
function permissionChanged() {
  status.value = ''
  void refresh()
}
chrome.permissions.onAdded.addListener(permissionChanged)
chrome.permissions.onRemoved.addListener(permissionChanged)
onMounted(refresh)
onUnmounted(() => {
  chrome.permissions.onAdded.removeListener(permissionChanged)
  chrome.permissions.onRemoved.removeListener(permissionChanged)
})
</script>

<template>
  <section class="card" aria-label="Flow page access">
    <h2>Flow page access</h2>
    <p>
      Open the Flow project in this window. The toolbar grants temporary access to its current tab.
      For access across Flow tabs, explicitly allow only flow.google.com.
    </p>
    <button :disabled="busy || granted" @click="grant">
      {{ granted ? 'Saved Flow access granted' : 'Grant Flow access' }}
    </button>
    <button v-if="granted" class="secondary" :disabled="busy" @click="revoke">
      Revoke saved Flow access
    </button>
    <p v-if="status" role="status">{{ status }}</p>
    <p class="muted">
      This optional Chrome permission persists until revoked. It is separate from local pairing,
      which still expires after 30 minutes. It never starts generation.
    </p>
  </section>
</template>
