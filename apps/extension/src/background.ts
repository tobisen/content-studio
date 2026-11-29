// Automatic panel opening can bypass activeTab. Use the normal action dispatcher.
// No credentials, cached URLs, message broker or content script in this worker.
function failed() {
  void chrome.action.setBadgeText({ text: '!' }).catch(() => undefined)
}
void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(failed)
chrome.action.onClicked.addListener((tab) => {
  // Static feedback only; never log Chrome errors, URLs or page data.
  void chrome.sidePanel
    .open({ windowId: tab.windowId })
    .then(() => chrome.action.setBadgeText({ text: '' }))
    .catch(failed)
})
