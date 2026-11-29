// No message broker, content script or credentials in the worker.
// Chrome opens the side panel only following the owner's toolbar action.
void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
