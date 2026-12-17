// Side3 background: open the panel from the toolbar icon, toggle it with ⌘⇧S / Ctrl+Shift+S,
// and notice news on tabs (1.10) so the panel can show it even when it was closed.
importScripts('query.js'); // actStep, markSeen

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

/* ---------- News on tabs (1.10) ----------
   Per tab id: t = last title, i = last favicon, u = page (no hash), s = unread count when last shown,
   f = the title or favicon changed in the background since then, r = until when changes are the page settling,
   p = the last time the tab was audible (0 if never). A change while it plays, or within 5 s after, is not a dot.
   s changes only when you look at the tab, or when the count goes down (actStep).
   Kept in storage.session (memory only, gone when Chrome quits), so it outlives this worker going to sleep. */
let act = null, actTimer = null, actQueue = Promise.resolve();
const actRun = (fn) => (actQueue = actQueue.then(fn).catch((e) => console.warn(e)));
async function actLoad() {
  if (!act) { try { act = (await chrome.storage.session.get('activity')).activity || {}; } catch { act = {}; } }
}
function actSave() {
  clearTimeout(actTimer);
  actTimer = setTimeout(() => chrome.storage.session.set({ activity: act }).catch(() => {}), 250);
}
const pageOf = (url) => (url || '').replace(/#.*$/, '');
async function inView(tab) { // the active tab of the focused window: you are looking at it
  if (!tab.active) return false;
  try { return (await chrome.windows.get(tab.windowId)).focused; } catch { return false; }
}

chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (!('title' in info || 'favIconUrl' in info || 'status' in info || 'url' in info || 'audible' in info)) return; // audible too, so the stop is recorded
  actRun(async () => {
    await actLoad();
    const a = act[tabId] = actStep(act[tabId], { title: tab.title, icon: tab.favIconUrl, page: pageOf(tab.url || tab.pendingUrl), status: info.status, tabStatus: tab.status, inView: await inView(tab), audible: !!tab.audible, now: Date.now() });
    actSave();
  });
});
// Showing a tab clears what it had.
chrome.tabs.onActivated.addListener(({ tabId }) => actRun(async () => {
  await actLoad();
  if (act[tabId]) { markSeen(act[tabId]); actSave(); }
}));
chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  actRun(async () => {
    await actLoad();
    const [tab] = await chrome.tabs.query({ active: true, windowId });
    if (tab && act[tab.id]) { markSeen(act[tab.id]); actSave(); }
  });
});
chrome.tabs.onRemoved.addListener((tabId) => actRun(async () => {
  await actLoad();
  if (act[tabId]) { delete act[tabId]; actSave(); }
}));
chrome.tabs.onReplaced.addListener((added, removed) => actRun(async () => {
  await actLoad();
  if (act[removed]) { delete act[removed]; actSave(); }
}));
