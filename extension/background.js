// Side3 background: open the panel from the toolbar icon, toggle it with ⌘⇧S / Ctrl+Shift+S,
// and notice news on tabs (1.10) so the panel can show it even when it was closed.
importScripts('query.js'); // parseCount, isNoiseChange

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
   f = the title or favicon changed in the background since then, r = until when changes are the page settling.
   Kept in storage.session (memory only, gone when Chrome quits), so it outlives this worker going to sleep. */
const SETTLE = 10000, LOADING = 9e15;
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
const countOf = (title) => parseCount(title) || 0;
function markSeen(a) { a.s = countOf(a.t); a.f = false; }
async function inView(tab) { // the active tab of the focused window: you are looking at it
  if (!tab.active) return false;
  try { return (await chrome.windows.get(tab.windowId)).focused; } catch { return false; }
}

chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (!('title' in info || 'favIconUrl' in info || 'status' in info || 'url' in info)) return;
  actRun(async () => {
    await actLoad();
    const now = Date.now(), page = pageOf(tab.url || tab.pendingUrl);
    let a = act[tabId];
    if (!a || a.u !== page) a = act[tabId] = { t: tab.title, i: tab.favIconUrl, u: page, s: countOf(tab.title), f: false, r: now + SETTLE }; // a new page: what it shows is not news
    if (info.status === 'loading') a.r = LOADING;
    else if (info.status === 'complete' || (a.r === LOADING && tab.status === 'complete')) a.r = now + SETTLE;
    const title = tab.title, icon = tab.favIconUrl;
    if (now < a.r || await inView(tab)) { a.t = title; a.i = icon; markSeen(a); actSave(); return; }
    const was = countOf(a.t), c = countOf(title);
    if (c < a.s) a.s = c; // read somewhere else: the count went down, so a new one shows again
    const changed = (title !== a.t && !isNoiseChange(a.t, title)) || (!!icon && !!a.i && icon !== a.i);
    if (c < was) a.f = false; // read somewhere else
    else if (changed && c === was) a.f = true; // a count that went up is the badge's job, not the dot's
    a.t = title; a.i = icon;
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
