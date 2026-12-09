// Side3 background: open the panel from the toolbar icon, and toggle it with ⌘⇧S / Ctrl+Shift+S.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
});
chrome.runtime.onStartup.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
});

// Windows whose panel is open: each open panel keeps a port to us.
const openWins = new Set();
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'panel') return;
  let wid = null;
  port.onMessage.addListener((m) => { if (m && m.windowId != null) { wid = m.windowId; openWins.add(wid); } });
  port.onDisconnect.addListener(() => { if (wid != null) openWins.delete(wid); });
});

chrome.commands.onCommand.addListener((cmd, tab) => {
  if (cmd !== 'toggle-sidebar') return;
  const windowId = tab && tab.windowId;
  if (windowId == null) return;
  if (openWins.has(windowId)) {
    // Hide: close the panel in this window.
    if (chrome.sidePanel.close) chrome.sidePanel.close({ windowId }).catch(() => chrome.runtime.sendMessage({ type: 'close-panel', windowId }));
    else chrome.runtime.sendMessage({ type: 'close-panel', windowId }).catch(() => {});
  } else {
    // Show: must be called right away, inside the keyboard gesture.
    chrome.sidePanel.open({ windowId }).catch(console.error);
  }
});
