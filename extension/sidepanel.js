/* Side3 — Arc/Dia-style side panel: favorites, bookmark Collections, vertical tabs, quick search. */
const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let BAR_ID = '1'; // main Bookmarks Bar: the account bar when Chrome has two
let LOCAL_BAR = null; // the other bar, only on this computer
const isBar = (id) => id === BAR_ID || (LOCAL_BAR && id === LOCAL_BAR);
/* i18n: English by default, Vietnamese when Chrome's language is Vietnamese (_locales/). */
const T = (key, ...subs) => chrome.i18n.getMessage(key, subs.map(String)) || key;
const GROUP_COLORS = { grey: '#9aa0a6', blue: '#5b8def', red: '#e8655b', yellow: '#f2b53b', green: '#4caf73', pink: '#ee6fa8', purple: '#a274f0', cyan: '#36b9c9', orange: '#f28c3b' };

let winId = null;
let state = { space: null, open: {} }; // persisted: selected space id + expanded folder ids
let barNodes = [];
let openUrls = new Set();
let openHosts = new Set();
let drag = null; // what is being dragged: { kind: 'tab'|'bm', id, folder, parentId, ids?, blocked? }
let selected = new Set(); // selected bookmark/folder ids in the current Collection
let anchor = null;        // last ⌘-clicked item, start of a Shift+click range
let chips = { scope: null, time: null }; // @tab / @bm / @ls and a time word, shown in the search box
let chipText = { scope: '', time: '' };  // the words the user typed, put back on Backspace
let suppressed = new Set();               // folded phrases Backspace just removed, so they don't become chips again
let keywords = {}; // sync: folded keyword → bookmark URL
let opens = {};    // local: norm(url) → [count, lastTs], this device only
let opensTimer = null, opensDirty = false;
let isMac = false;
let libOn = false, libTab = 'hist', libSeq = 0;
let tabAct = {};                     // session, kept by background.js: what each tab has that you haven't seen (1.10)
let actOff = {}, actAllOff = false;  // sync: sites whose badges are off, or all off

/* Stroke icons (static markup, never user data). */
const ICONS = {
  caret: '<path d="m9 6 6 6-6 6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  colAdd: '<path d="M6 3h12v18l-6-4-6 4z"/><path d="M12 7v6M9 10h6"/>',
  colOn: '<path d="M6 3h12v18l-6-4-6 4z"/><path d="m9 10 2 2 4-4"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  unstar: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/><path d="M4 4l16 16"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  arrow: '<path d="M7 17 17 7M9 7h8v8"/>',
  folderAdd: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10v6M9 13h6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  panelLeft: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  group: '<rect x="3" y="7" width="14" height="13" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v10"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  tab: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M16 7l3 3"/>',
  sort: '<path d="M8 7v10M5 14l3 3 3-3M16 17V7M13 10l3-3 3 3"/>',
  move: '<path d="M5 12h11M12 7l5 5-5 5"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  bellOff: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M3 3l18 18"/>',
  laptop: '<path d="M4 6h16v10H4zM2 19h20"/>',
  cloudUp: '<path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9zM12 16v-5M9.5 13.5 12 11l2.5 2.5"/>',
};
function ico(name, cls, filled) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('fill', filled ? 'currentColor' : 'none');
  svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round'); svg.setAttribute('aria-hidden', 'true');
  if (cls) svg.setAttribute('class', cls);
  svg.innerHTML = ICONS[name];
  return svg;
}
function iconBtn(name, label, { on = false, filled = false } = {}) {
  const b = el('button', 'btn-ic' + (on ? ' on' : '')); b.title = label; b.setAttribute('aria-label', label);
  b.append(ico(name, null, filled)); return b;
}

const chromeIcon = (url, size = 32) => {
  const u = new URL(chrome.runtime.getURL('/_favicon/'));
  u.searchParams.set('pageUrl', url); u.searchParams.set('size', String(size));
  return u.toString();
};
/* Bookmark icons. Chrome's _favicon only knows URLs it has opened letter for letter: a Sheets link shared
   as ?usp=sharing or #gid=0, or a doc never opened on this device, gets a grey globe. So Side3 remembers
   the icon each tab shows, per page (no query, no hash), and for a page it hasn't seen uses the icon most
   pages of the same app show: host + first path part, so docs.google.com/spreadsheets and /document
   keep their own. */
let tabIcons = {};   // local: page key → [favIconUrl, last seen], at most 3000
let tabIconsTimer = null, appIcons = null;
const pageKey = (url) => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.host + u.pathname.replace(/\/$/, '') : ''; } catch { return ''; } };
const appOf = (key) => { const [h, first = ''] = key.split('/'); return h + '/' + first; };
function appIcon(app) {
  if (!appIcons) { // an app's icon = the one at least 2 in 3 of its known pages show (a site with an icon per page has none)
    const tally = {};
    for (const [k, [icon]] of Object.entries(tabIcons)) { const a = (tally[appOf(k)] ||= {}); a[icon] = (a[icon] || 0) + 1; }
    appIcons = {};
    for (const [a, counts] of Object.entries(tally)) {
      const all = Object.values(counts).reduce((s, n) => s + n, 0);
      const [icon, n] = Object.entries(counts).sort((x, y) => y[1] - x[1])[0];
      if (n * 3 >= all * 2) appIcons[a] = icon;
    }
  }
  return appIcons[app];
}
function favicon(url, size = 32) {
  const k = pageKey(url);
  return (k && (tabIcons[k]?.[0] || appIcon(appOf(k)))) || chromeIcon(url, size);
}
/* Remember a tab's icon. Returns true when it is new, so bookmark icons can be repainted. */
function noteIcon(t) {
  const icon = t.favIconUrl, k = pageKey(t.url);
  if (!k || !icon || icon.length > 4096 || !/^(https?:|data:image\/)/.test(icon)) return false;
  // A favicon wearing an unread badge is not the site's icon: skip a tab with news, or whose icon just changed
  // in the background (background.js may not have said so yet), or an icon named like a badge.
  const a = tabAct[t.id];
  const moved = a && !t.active && a.i && icon !== a.i && Date.now() >= (a.r || 0);
  if (moved || (a && (a.f || (parseCount(a.t) || 0) > (a.s || 0))) || /unread|badge|notif/i.test(icon)) return false;
  const cur = tabIcons[k], now = Date.now();
  if (cur && cur[0] === icon && now - cur[1] < 864e5) return false; // same icon: refresh its date once a day
  tabIcons[k] = [icon, now]; appIcons = null;
  const keys = Object.keys(tabIcons);
  if (keys.length > 3000) {
    keys.sort((a, b) => tabIcons[a][1] - tabIcons[b][1]);
    for (let i = 0; i < keys.length - 3000; i++) delete tabIcons[keys[i]];
  }
  if (!tabIconsTimer) tabIconsTimer = setTimeout(async () => { tabIconsTimer = null; try { await chrome.storage.local.set({ tabIcons }); } catch {} }, 1000);
  return !cur || cur[0] !== icon;
}
/* A remembered icon that fails to load (offline, moved) falls back to Chrome's. */
const img = (src, page) => {
  const i = el('img', 'fav'); i.src = src; i.alt = ''; i.loading = 'lazy';
  if (page) i.addEventListener('error', () => { const c = chromeIcon(page); if (i.src !== c) i.src = c; });
  return i;
};
/* Tabs taught Side3 new icons: swap them into the bookmarks already drawn. */
function repaintIcons() {
  document.querySelectorAll('#space .row[data-url] > img.fav').forEach((i) => { const s = favicon(i.parentNode.dataset.url); if (i.src !== s) i.src = s; });
  document.querySelectorAll('#favs .fav-tile[data-url] > img').forEach((i) => { const s = favicon(i.parentNode.dataset.url, 64); if (i.src !== s) i.src = s; });
}
const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const norm = (url) => (url || '').replace(/#.*$/, '').replace(/\/$/, '');
/* How often a bookmark is opened from Side3. At most one write a second, 3000 URLs kept. */
function noteOpen(url) {
  const k = norm(url);
  if (!k || /^(chrome|chrome-extension):/i.test(k)) return;
  const cur = opens[k] || [0, 0];
  opens[k] = [cur[0] + 1, Date.now()];
  const keys = Object.keys(opens);
  if (keys.length > 3000) {
    keys.sort((a, b) => (opens[a][1] || 0) - (opens[b][1] || 0));
    for (let i = 0; i < keys.length - 3000; i++) delete opens[keys[i]];
  }
  opensDirty = true;
  if (opensTimer) return;
  opensTimer = setTimeout(async () => {
    opensTimer = null;
    if (!opensDirty) return;
    opensDirty = false;
    try { await chrome.storage.local.set({ opens }); } catch {}
  }, 1000);
}

function toast(msg, action) {
  let t = $('.toast'); if (!t) { t = el('div', 'toast'); document.body.append(t); }
  t.replaceChildren(el('span', null, msg));
  if (action) {
    const b = el('button', 'toast-act', action.label); b.type = 'button';
    b.addEventListener('click', () => { t.classList.remove('show'); action.fn(); });
    t.append(b);
  }
  t.classList.toggle('has-act', !!action); t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), action ? 6000 : 1600);
}
async function save() { await chrome.storage.local.set({ sidebar: state }); }

/* Open a URL the Arc way: switch to an existing tab if it's already open, else open a new tab. */
async function openUrl(url, { background = false } = {}) {
  if (!background) {
    const tabs = await chrome.tabs.query({ windowId: winId });
    const hit = tabs.find((t) => norm(t.url) === norm(url) || norm(t.pendingUrl) === norm(url));
    if (hit) { await chrome.tabs.update(hit.id, { active: true }); return; }
  }
  await chrome.tabs.create({ url, windowId: winId, active: !background });
}
/* Left click opens, middle click opens in the background. Right click only shows the menu (auxclick also fires for it). */
const clickOpen = (url) => (e) => {
  if (e.button === 2) return;
  e.preventDefault(); noteOpen(url); openUrl(url, { background: e.metaKey || e.ctrlKey || e.button === 1 });
};

/* ---------- Bookmarks: favorites + spaces ---------- */
/* Fetch everything first, build off-screen, then swap in one go: emptying the list while waiting
   for Chrome made the panel flash and jump back to the top. */
/* Account bar (syncing) and, when Chrome has both, the bar that stays on this computer. */
async function loadBars() {
  try { ({ main: BAR_ID, local: LOCAL_BAR } = pickBars(await chrome.bookmarks.getChildren('0'))); }
  catch { BAR_ID = '1'; LOCAL_BAR = null; }
}
async function renderBookmarks() {
  await loadBars();
  const mainKids = await chrome.bookmarks.getChildren(BAR_ID);
  const localKids = LOCAL_BAR ? await chrome.bookmarks.getChildren(LOCAL_BAR) : [];
  barNodes = [...mainKids, ...localKids];
  const favs = barNodes.filter((n) => n.url);
  const spaces = barNodes.filter((n) => !n.url);
  const barTree = (await chrome.bookmarks.getSubTree(BAR_ID))[0];
  const localTree = LOCAL_BAR ? (await chrome.bookmarks.getSubTree(LOCAL_BAR))[0] : null;
  if (!spaces.find((s) => s.id === state.space)) {
    state.space = (spaces.find((s) => /WIP/i.test(s.title)) || spaces[0] || {}).id || null;
  }
  let sub = null;
  if (state.space) { try { [sub] = await chrome.bookmarks.getSubTree(state.space); } catch {} }

  const fv = document.createDocumentFragment();
  for (const b of favs) {
    const local = LOCAL_BAR && b.parentId === LOCAL_BAR;
    const name = b.title || host(b.url);
    const t = el('button', 'fav-tile' + (favOpen(b.url) ? ' open' : '') + (favView(b.url) ? ' view' : '') + (local ? ' local' : '')); t.dataset.url = b.url;
    t.title = T('favTileTip', name) + (local ? ' · ' + T('localOnly') : '');
    t.setAttribute('aria-label', name + (local ? ' · ' + T('localOnly') : ''));
    const i = el('img'); i.src = favicon(b.url, 64); i.alt = ''; t.append(i);
    if (local) { const loc = el('span', 'loc'); loc.append(ico('laptop')); t.append(loc); }
    i.addEventListener('error', () => { const c = chromeIcon(b.url, 64); if (i.src !== c) i.src = c; });
    t.addEventListener('click', clickOpen(b.url)); t.addEventListener('auxclick', clickOpen(b.url));
    onEdit(t, b);
    dragSource(t, () => ({ kind: 'bm', id: b.id, folder: false, parentId: b.parentId }));
    dropTarget(t, { axis: 'x', accepts: (d) => d.kind === 'tab' || !d.folder, mode: () => 'order',
      onDrop: (d, z) => placeAt(d, b.parentId, posOf(b, z), true) });
    fv.append(t);
  }

  const counts = Object.fromEntries([...(barTree.children || []), ...(localTree?.children || [])].filter((n) => !n.url).map((n) => [n.id, countLinks(n)]));
  const nav = document.createDocumentFragment();
  for (const s of spaces) {
    const local = LOCAL_BAR && s.parentId === LOCAL_BAR;
    const c = el('button', 'chip' + (s.id === state.space ? ' on' : '') + (local ? ' local' : ''), s.title);
    if (local) { const loc = el('span', 'loc'); loc.append(ico('laptop')); c.prepend(loc); }
    c.append(el('span', 'n', String(counts[s.id] ?? '')));
    c.addEventListener('click', () => { state.space = s.id; save(); refresh(); });
    c.addEventListener('dblclick', (e) => { e.preventDefault(); openEditor(s); });
    onEdit(c, s); c.title = T('collectionTip', s.title) + (local ? ' · ' + T('localOnly') : '');
    if (local) c.setAttribute('aria-label', s.title + ' · ' + T('localOnly'));
    dragSource(c, () => ({ kind: 'bm', id: s.id, folder: true, parentId: s.parentId }));
    const isBarFolder = (d) => d.kind === 'bm' && d.folder && isBar(d.parentId);
    dropTarget(c, { axis: 'x', accepts: (d) => d.id !== s.id, mode: (d) => (isBarFolder(d) ? 'order' : 'into'),
      onDrop: (d, z) => (z === 'into' ? placeAt(d, s.id) : placeAt(d, s.parentId, posOf(s, z))) });
    nav.append(c);
  }
  const box = document.createDocumentFragment();
  if (sub && !sub.children?.length) box.append(el('div', 'empty', T('emptyCollection')));
  for (const n of sub?.children || []) box.append(bmNode(n, 1));

  // swap in synchronously: no empty frame, so nothing flashes and the scroll position holds
  $('#favs').replaceChildren(fv); $('#favCount').textContent = favs.length || '';
  $('#spaces').replaceChildren(nav); $('#space').replaceChildren(box);
  paintSelection();
  paintActivity();
  renderIntro(spaces.length);
}

/* ---------- First run ----------
   No folders on the Bookmarks Bar yet: a welcome card that makes the first Collection.
   Folders already there: a one-time card on how Side3 maps to bookmarks.
   Both bars have bookmarks: that note sits above the intro card until it is dismissed. */
let introSeen = false;
let twoBarsSeen = false;
function twoBarsCard(nSpaces) {
  const card = el('div', 'intro card');
  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico'); icon.append(ico('laptop'));
  const tt = el('div', 'ed-title'); tt.append(el('b', null, T('twoBarsTitle')), el('span', null, T('twoBarsSub')));
  head.append(icon, tt);
  const okb = el('button', 'btn secondary', T('introOk')); okb.type = 'button';
  okb.addEventListener('click', () => { twoBarsSeen = true; chrome.storage.local.set({ twoBarsSeen: true }); renderIntro(nSpaces); });
  const row = el('div', 'ed-btns'); row.append(el('span', 'sp'), okb);
  card.append(head, row);
  return card;
}
function introCard(nSpaces) {
  const card = el('div', 'intro card');
  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico'); icon.append(ico(nSpaces ? 'panelLeft' : 'folderAdd'));
  const tt = el('div', 'ed-title'); tt.append(el('b', null, T(nSpaces ? 'introTitle' : 'welcomeTitle')), el('span', null, T(nSpaces ? 'introSub' : 'welcomeSub')));
  head.append(icon, tt);
  card.append(head);
  if (nSpaces) {
    const tips = el('ul', 'intro-tips');
    for (const k of ['introTip1', 'introTip2', 'introTip3']) tips.append(el('li', null, T(k, /Mac/i.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K')));
    const okb = el('button', 'btn secondary', T('introOk')); okb.type = 'button';
    okb.addEventListener('click', () => { introSeen = true; chrome.storage.local.set({ introSeen: true }); renderIntro(nSpaces); });
    const row = el('div', 'ed-btns'); row.append(el('span', 'sp'), okb);
    card.append(tips, row);
  } else {
    const n = tabsNow.filter((t) => !t.pinned && savable(t.url)).length;
    const row = el('div', 'intro-btns');
    if (n) {
      const mk = el('button', 'btn primary'); mk.type = 'button';
      mk.append(ico('folderAdd'), document.createTextNode(T('welcomeFromTabs', n)));
      mk.addEventListener('click', tabsToCollection); row.append(mk);
    }
    const empty = el('button', 'btn secondary', T('welcomeEmpty')); empty.type = 'button';
    empty.addEventListener('click', newCollection); row.append(empty);
    card.append(row, el('div', 'ed-help', T('welcomeHelp')));
  }
  return card;
}
function renderIntro(nSpaces) {
  const box = $('#intro');
  const showTwo = !twoBarsSeen && !!LOCAL_BAR && barNodes.some((n) => n.parentId === BAR_ID) && barNodes.some((n) => n.parentId === LOCAL_BAR);
  const showIntro = !(nSpaces && introSeen);
  if (!showTwo && !showIntro) { box.hidden = true; box.replaceChildren(); return; }
  const cards = [];
  if (showTwo) cards.push(twoBarsCard(nSpaces));
  if (showIntro) cards.push(introCard(nSpaces));
  box.replaceChildren(...cards); box.hidden = false;
}

/* ---------- Multi-select (bookmarks and folders in the current Collection) ----------
   ⌘/Ctrl+click toggles an item, Shift+click selects a range, a plain click opens as usual.
   Dragging a selected item moves the whole selection; Delete removes it (with Undo). */
const visibleItems = () => [...document.querySelectorAll('#space [data-id]')].filter((x) => x.offsetParent !== null);
const itemBox = (node) => (node.matches('.folder > .row') ? node.parentElement : node); // a folder's head stands for the whole folder
function paintSelection() {
  const vis = new Set(visibleItems().map((x) => x.dataset.id));
  for (const id of selected) if (!vis.has(id)) selected.delete(id); // gone, or hidden in a collapsed folder
  if (anchor && !vis.has(anchor)) anchor = null;
  document.querySelectorAll('#space [data-id]').forEach((x) => {
    const on = selected.has(x.dataset.id); x.classList.toggle('selected', on); x.setAttribute('aria-selected', String(on));
  });
}
function clearSelection() { if (!selected.size && !anchor) return; selected.clear(); anchor = null; paintSelection(); }
/* Selected items in on-screen order, without those already inside a selected folder (they move with it). */
function selectedTop() {
  return visibleItems().filter((x) => {
    if (!selected.has(x.dataset.id)) return false;
    for (let f = itemBox(x).parentElement?.closest('.folder'); f; f = f.parentElement?.closest('.folder')) if (selected.has(f.dataset.fid)) return false;
    return true;
  }).map((x) => x.dataset.id);
}
function selectable(node, n) {
  node.dataset.id = n.id; node.tabIndex = -1; node.setAttribute('role', 'treeitem');
  node.addEventListener('click', (e) => {
    const toggle = e.metaKey || e.ctrlKey;
    if (!toggle && !e.shiftKey) { clearSelection(); return; } // plain click: open / expand as usual
    e.preventDefault(); e.stopImmediatePropagation();
    const ids = visibleItems().map((x) => x.dataset.id);
    if (e.shiftKey && anchor && ids.includes(anchor)) {
      const a = ids.indexOf(anchor), b = ids.indexOf(n.id);
      if (!toggle) selected.clear();
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) selected.add(ids[i]);
    } else {
      if (selected.has(n.id)) selected.delete(n.id); else selected.add(n.id);
      anchor = n.id;
    }
    paintSelection();
    if (selected.size > 1) toast(T('selCount', selected.size));
  });
}
/* Keyboard in the Collection tree: ↑↓ Home End move, → ← open / close / go in and out, Enter opens
   (⌘/Ctrl+Enter in the background), Space selects, Shift+↑↓ extends, ⌘/Ctrl+A selects all, F2 renames. */
let lastFocus = null;
function treeKeys(e) {
  const row = e.target.closest?.('#space [data-id]');
  const list = visibleItems();
  if (!row) { // focus is on the tree itself
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { e.preventDefault(); list[e.key === 'ArrowUp' || e.key === 'End' ? list.length - 1 : 0]?.focus(); }
    return;
  }
  const i = list.indexOf(row), id = row.dataset.id, box = itemBox(row), isFolder = box !== row;
  const mod = e.metaKey || e.ctrlKey;
  const go = (to) => {
    if (!to) return;
    if (e.shiftKey) { // extend the selection from the anchor
      if (!anchor) anchor = id;
      const ids = list.map((x) => x.dataset.id), a = ids.indexOf(anchor), b = ids.indexOf(to.dataset.id);
      selected = new Set(ids.slice(Math.min(a, b), Math.max(a, b) + 1)); paintSelection();
    }
    to.focus(); to.scrollIntoView({ block: 'nearest' });
  };
  const handled = () => { e.preventDefault(); e.stopPropagation(); };
  switch (e.key) {
    case 'ArrowDown': handled(); go(list[i + 1]); break;
    case 'ArrowUp': handled(); go(list[i - 1]); break;
    case 'Home': handled(); go(list[0]); break;
    case 'End': handled(); go(list[list.length - 1]); break;
    case 'ArrowRight': handled();
      if (isFolder && !box.classList.contains('open')) box._setOpen(true);
      else if (isFolder) go(box.querySelector(':scope > .kids [data-id]'));
      break;
    case 'ArrowLeft': handled();
      if (isFolder && box.classList.contains('open')) box._setOpen(false);
      else go(box.parentElement?.closest('.folder')?.querySelector(':scope > .row'));
      break;
    case 'Enter': handled();
      if (isFolder) box._setOpen(!box.classList.contains('open')); else { noteOpen(row.dataset.url); openUrl(row.dataset.url, { background: mod }); }
      break;
    case ' ': handled();
      if (selected.has(id)) selected.delete(id); else selected.add(id);
      anchor = id; paintSelection(); if (selected.size > 1) toast(T('selCount', selected.size));
      break;
    case 'F2': handled(); chrome.bookmarks.get(id).then(([n]) => openEditor(n)); break;
    case 'a': case 'A': if (!mod) break; handled();
      selected = new Set(list.map((x) => x.dataset.id)); anchor = list[0]?.dataset.id || null; paintSelection();
      if (selected.size > 1) toast(T('selCount', selected.size));
      break;
  }
}

/* What a bookmark drag carries: the whole selection when dragging a selected item, else just this one. */
const bmDrag = (n, folder) => () => {
  if (!selected.has(n.id)) clearSelection();
  const ids = selected.size > 1 ? selectedTop() : [n.id];
  const blocked = new Set(ids); // can't drop onto the dragged items or inside them
  for (const id of ids) document.querySelector(`#space .folder[data-fid="${id}"]`)?.querySelectorAll('[data-id]').forEach((x) => blocked.add(x.dataset.id));
  const anyFolder = ids.some((id) => document.querySelector(`#space .folder[data-fid="${id}"]`));
  return { kind: 'bm', id: n.id, ids, blocked, folder: folder || anyFolder, parentId: n.parentId };
};
const notDragged = (n) => (d) => d.id !== n.id && !d.blocked?.has(n.id);

function bmNode(n, depth = 1) {
  if (n.url) {
    const r = el('div', 'row' + (openUrls.has(norm(n.url)) ? ' open-dot' : ''));
    r.title = n.url; r.dataset.url = n.url;
    r.append(img(favicon(n.url), n.url), el('span', 't', n.title || host(n.url)), el('span', 'sub', host(n.url)), editActs(n));
    selectable(r, n); r.setAttribute('aria-level', depth);
    r.addEventListener('click', clickOpen(n.url)); r.addEventListener('auxclick', clickOpen(n.url));
    onEdit(r, n);
    dragSource(r, bmDrag(n, false));
    dropTarget(r, { accepts: notDragged(n), mode: () => 'order', onDrop: (d, z) => placeAt(d, n.parentId, posOf(n, z)) });
    return r;
  }
  const f = el('div', 'folder' + (state.open[n.id] ? ' open' : '')); f.dataset.fid = n.id;
  const head = el('div', 'row');
  const count = countLinks(n);
  head.append(ico('caret', 'caret'), ico('folder', 'ic'), el('span', 't', n.title), el('span', 'sub', String(count)), editActs(n));
  onEdit(head, n);
  selectable(head, n); head.setAttribute('aria-level', depth); head.setAttribute('aria-expanded', String(!!state.open[n.id]));
  head.addEventListener('click', () => setOpen(!f.classList.contains('open')));
  dragSource(head, bmDrag(n, true));
  dropTarget(head, { accepts: notDragged(n), mode: () => 'orderInto',
    onDrop: async (d, z) => {
      if (z !== 'into') return placeAt(d, n.parentId, posOf(n, z));
      await placeAt(d, n.id); state.open[n.id] = true; save();
    } });
  // A folder's contents are built the first time it is opened, not while it stays closed.
  const kids = el('div', 'kids'); kids.setAttribute('role', 'group');
  const build = () => { if (kids.dataset.built) return; kids.dataset.built = '1'; for (const c of n.children || []) kids.append(bmNode(c, depth + 1)); };
  function setOpen(open) {
    if (open) { build(); state.open[n.id] = true; } else delete state.open[n.id];
    f.classList.toggle('open', open); head.setAttribute('aria-expanded', String(open)); save(); paintSelection();
  }
  // Spring-loaded folder: hold a drag over a closed folder and it opens, so you can drop deeper inside.
  let spring = null;
  const unspring = () => { clearTimeout(spring); spring = null; };
  head.addEventListener('dragover', () => {
    if (spring || f.classList.contains('open') || !drag || !notDragged(n)(drag)) return;
    spring = setTimeout(() => { spring = null; if (drag) setOpen(true); }, 700);
  });
  head.addEventListener('dragleave', (e) => { if (!head.contains(e.relatedTarget)) unspring(); });
  head.addEventListener('drop', unspring); head.addEventListener('dragend', unspring);
  f._setOpen = setOpen;
  if (state.open[n.id]) build();
  f.append(head, kids);
  return f;
}
/* ---------- Edit / rename bookmarks & folders ---------- */
function editActs(n) {
  const acts = el('span', 'acts');
  const b = iconBtn('edit', n.url ? T('editLink') : T('renameFolder'));
  b.addEventListener('click', (e) => { e.stopPropagation(); openEditor(n); });
  const d = iconBtn('trash', n.url ? T('deleteBookmark') : T('deleteFolder'));
  d.addEventListener('click', (e) => { e.stopPropagation(); deleteWithUndo(n); });
  acts.append(b, d); return acts;
}
/* Recreate a deleted bookmark subtree in place (for Undo). */
async function restoreTree(node, parentId, index) {
  const made = await chrome.bookmarks.create({ parentId, index, title: node.title, ...(node.url ? { url: node.url } : {}) });
  for (const c of node.children || []) await restoreTree(c, made.id);
  return made;
}
/* Delete several bookmarks/folders at once, with one Undo that puts them all back where they were. */
async function deleteManyWithUndo(ids) {
  if (ids.length === 1) { const [n] = await chrome.bookmarks.get(ids[0]); clearSelection(); return deleteWithUndo(n); }
  const snaps = [];
  for (const id of ids) { try { snaps.push((await chrome.bookmarks.getSubTree(id))[0]); } catch {} }
  await batch(async () => { for (const s of snaps) { try { if (s.url) await chrome.bookmarks.remove(s.id); else await chrome.bookmarks.removeTree(s.id); } catch {} } });
  clearSelection();
  toast(T('toastDeletedN', snaps.length), { label: T('undo'), fn: async () => {
    try {
      // lowest original index first, so every later index is right again
      await batch(async () => { for (const s of [...snaps].sort((a, b) => a.index - b.index)) await restoreTree(s, s.parentId, s.index); });
      toast(T('toastRestored'));
    } catch (err) { console.warn(err); toast(T('toastCantMove')); }
  } });
}
/* Delete a bookmark, folder or Collection, with Undo (recreates the whole subtree in place). */
async function deleteWithUndo(n) {
  const [snap] = await chrome.bookmarks.getSubTree(n.id);
  if (snap.url) await chrome.bookmarks.remove(n.id); else await chrome.bookmarks.removeTree(n.id);
  const msg = T(snap.url ? 'toastDeleted' : 'toastFolderDeleted');
  toast(msg, { label: T('undo'), fn: async () => {
    try {
      const made = await batch(() => restoreTree(snap, snap.parentId, snap.index));
      if (!snap.url && isBar(snap.parentId)) { state.space = made.id; save(); }
      toast(T('toastRestored'));
    } catch (err) { console.warn(err); toast(T('toastCantMove')); }
  } });
}
/* ---------- Right-click menu ---------- */
function closeMenu() { $('#ctxmenu')?.remove(); }
function showMenu(e, items) {
  e.preventDefault(); e.stopPropagation(); closeMenu();
  const m = el('div', 'ctxmenu'); m.id = 'ctxmenu'; m.setAttribute('role', 'menu');
  for (const it of items) {
    if (it === '-') { m.append(el('div', 'sep')); continue; }
    const b = el('button', 'mi' + (it.danger ? ' danger' : '')); b.type = 'button'; b.setAttribute('role', 'menuitem');
    b.append(ico(it.icon), el('span', null, it.label));
    b.addEventListener('click', () => { closeMenu(); it.fn(); });
    m.append(b);
  }
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(e.clientX, innerWidth - r.width - 4)) + 'px';
  m.style.top = Math.max(4, Math.min(e.clientY, innerHeight - r.height - 4)) + 'px';
  m.querySelector('button')?.focus();
}
/* Create a folder, open its parent, and let the user name it right away. */
async function newFolder(parentId, index) {
  const f = await chrome.bookmarks.create({ parentId, ...(index == null ? {} : { index }), title: T('newFolderName') });
  if (parentId !== state.space && !isBar(parentId)) state.open[parentId] = true;
  await save(); refresh(); openEditor(f);
}
async function newCollection() {
  const f = await chrome.bookmarks.create({ parentId: BAR_ID, title: T('newCollectionName') });
  state.space = f.id; await save(); refresh(); openEditor(f);
}
/* A local Favorite goes after the last account Favorite; a local Collection goes to the end of the account bar. */
async function moveToAccount(n) {
  const kids = await chrome.bookmarks.getChildren(BAR_ID);
  const index = n.url ? kids.reduce((m, k, i) => (k.url ? i : m), -1) + 1 : kids.length;
  const before = await snapshotParents([n.id]);
  await chrome.bookmarks.move(n.id, { parentId: BAR_ID, index });
  toast(T('toastToAccount'), { label: T('undo'), fn: () => restoreOrder(before, [n.id]) });
}
function menuFor(n) {
  const isLink = !!n.url, isFav = isLink && isBar(n.parentId), isCol = !isLink && isBar(n.parentId);
  const items = [];
  if (isLink) {
    items.push({ icon: 'arrow', label: T('menuOpen'), fn: () => { noteOpen(n.url); openUrl(n.url); } });
    items.push({ icon: 'arrow', label: T('menuOpenBg'), fn: () => { noteOpen(n.url); openUrl(n.url, { background: true }); } });
    items.push({ icon: 'edit', label: T(isFav ? 'editFavorite' : 'editLink'), fn: () => openEditor(n) });
    if (!isFav) items.push({ icon: 'folderAdd', label: T('newFolder'), fn: () => newFolder(n.parentId, n.index + 1) });
    items.push({ icon: 'move', label: T('menuMove'), fn: () => moveBookmarks([n.id]) });
    if (LOCAL_BAR && n.parentId === LOCAL_BAR) items.push({ icon: 'cloudUp', label: T('menuToAccount'), fn: () => moveToAccount(n) });
    if (isFav) items.push(actItem(n.url));
  } else {
    items.push({ icon: 'folderAdd', label: T(isCol ? 'newFolderInCol' : 'newFolderInside'), fn: () => (isCol ? (state.space = n.id, newFolder(n.id)) : newFolder(n.id)) });
    items.push({ icon: 'edit', label: T(isCol ? 'renameCollection' : 'renameFolder'), fn: () => openEditor(n) });
    items.push({ icon: 'move', label: T('menuMove'), fn: () => moveBookmarks([n.id]) });
    if (LOCAL_BAR && n.parentId === LOCAL_BAR) items.push({ icon: 'cloudUp', label: T('menuToAccount'), fn: () => moveToAccount(n) });
    items.push('-');
    items.push({ icon: 'sort', label: T('menuSort'), fn: () => openSort(n) });
    items.push({ icon: 'copy', label: T('menuCopyMd'), fn: () => copyMarkdown(n.id) });
    items.push({ icon: 'history', label: T('menuTidy'), fn: () => openTidy(n) });
  }
  items.push('-');
  items.push(isFav
    ? { icon: 'unstar', label: T('unpin'), danger: true, fn: async () => { await chrome.bookmarks.remove(n.id); toast(T('toastFavRemoved')); } }
    : { icon: 'trash', label: T('delete'), danger: true, fn: () => deleteWithUndo(n) });
  return items;
}
/* Right-click on a selected item when several are selected: act on all of them. */
function menuForSelection() {
  const ids = selectedTop();
  const urls = [...document.querySelectorAll('#space .row[data-id]')].filter((x) => ids.includes(x.dataset.id) && !x.matches('.folder > .row')).map((x) => x.title);
  const items = [];
  if (urls.length) items.push({ icon: 'arrow', label: T('menuOpenNBg', urls.length), fn: async () => { for (const u of urls) { noteOpen(u); await openUrl(u, { background: true }); } } }, '-');
  items.push({ icon: 'move', label: T('menuMove'), fn: () => moveBookmarks(ids) });
  items.push({ icon: 'copy', label: T('menuCopyMd'), fn: () => copyMarkdownIds(ids) });
  items.push({ icon: 'trash', label: T('menuDeleteN', ids.length), danger: true, fn: () => deleteManyWithUndo(ids) });
  return items;
}
function onEdit(node, n) {
  node.addEventListener('contextmenu', (e) => {
    if (selected.size > 1 && selected.has(n.id)) return showMenu(e, menuForSelection());
    clearSelection(); showMenu(e, menuFor(n));
  });
}

function fixUrl(u) {
  u = u.trim(); if (!u) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
  try { new URL(u); return u; } catch { return null; }
}
function openEditor(n) {
  closeEditor();
  const isLink = !!n.url;
  const isFav = isLink && isBar(n.parentId);
  const isCol = !isLink && isBar(n.parentId);
  const wrap = el('div', 'editor-wrap'); wrap.id = 'editor';
  const card = el('form', 'editor'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');

  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico');
  if (isLink) icon.append(img(favicon(n.url, 64), n.url)); else icon.append(ico('folder'));
  const tt = el('div', 'ed-title');
  const heading = T(isFav ? 'editFavorite' : isLink ? 'editBookmark' : isCol ? 'renameCollection' : 'renameFolder');
  const sub = isFav ? T('favSub') : isLink ? host(n.url) : isCol ? T('colSub') : T('folderSub');
  tt.append(el('b', null, heading), el('span', null, sub));
  const x = iconBtn('close', T('close')); x.type = 'button'; x.addEventListener('click', closeEditor);
  head.append(icon, tt, x); card.append(head);

  const fTitle = el('label', 'field', T('fieldName')); const title = el('input');
  title.value = n.title || ''; title.placeholder = isLink ? host(n.url) : T('folderNamePh'); title.spellcheck = false;
  fTitle.append(title); card.append(fTitle);
  let url = null, kwInput = null; const err = el('div', 'ed-err');
  if (isLink) {
    const fUrl = el('label', 'field', T('fieldLink')); url = el('input');
    url.value = n.url; url.placeholder = 'https://…'; url.spellcheck = false;
    fUrl.append(url); card.append(fUrl, el('span', 'ed-help', T(isFav ? 'helpFav' : 'helpLink')));
    const fKw = el('label', 'field');
    const lab = el('span', 'field-lab');
    lab.append(document.createTextNode(T('fieldKeyword')), el('span', 'badge-new', T('badgeNew')));
    const wrap = el('span', 'field-key'); wrap.append(ico('key'));
    kwInput = el('input'); kwInput.spellcheck = false; kwInput.autocapitalize = 'off';
    kwInput.value = Object.keys(keywords).find((k) => norm(keywords[k]) === norm(n.url)) || '';
    wrap.append(kwInput); fKw.append(lab, wrap);
    card.append(fKw, el('span', 'ed-help', T('helpKeyword1')), el('span', 'ed-help', T('helpKeyword2')));
  }
  card.append(err);

  const row = el('div', 'ed-btns');
  if (isFav) {
    const un = el('button', 'btn danger'); un.type = 'button'; un.append(ico('unstar'), document.createTextNode(T('unpin')));
    un.addEventListener('click', async () => { await chrome.bookmarks.remove(n.id); toast(T('toastFavRemoved')); closeEditor(); });
    row.append(un);
  } else {
    const del = el('button', 'btn danger'); del.type = 'button'; del.append(ico('trash'), document.createTextNode(T('delete')));
    del.addEventListener('click', async () => { closeEditor(); await deleteWithUndo(n); });
    row.append(del);
  }
  row.append(el('span', 'sp'));
  const cancel = el('button', 'btn secondary', T('cancel')); cancel.type = 'button';
  const ok = el('button', 'btn primary', T('save')); ok.type = 'submit';
  row.append(cancel, ok); card.append(row);
  const foot = el('div', 'ed-foot'); foot.append(el('span', null, T('footEnter')), el('span', null, T('footEsc')), el('span', null, T(isLink ? 'footKeyword' : 'footRight')));
  card.append(foot);

  cancel.addEventListener('click', closeEditor);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeEditor(); });
  card.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeEditor(); } });
  card.addEventListener('submit', async (e) => {
    e.preventDefault();
    const changes = { title: title.value.trim() };
    if (!isLink && !changes.title) { err.textContent = T('errFolderName'); title.focus(); return; }
    let nextKw = null;
    if (isLink) {
      const u = fixUrl(url.value);
      if (!u) { err.textContent = T('errLink'); url.focus(); return; }
      changes.url = u;
      const rawKw = kwInput.value.trim();
      const foldedKw = fold(rawKw);
      if (rawKw && (/\s/.test(rawKw) || rawKw.startsWith('@') || [...rawKw].length > 32)) {
        err.textContent = T('errKeywordBad'); kwInput.focus(); return;
      }
      if (foldedKw) {
        const owner = keywords[foldedKw];
        if (owner && norm(owner) !== norm(n.url)) {
          let name = host(owner);
          try { const hit = (await bookmarkIndex()).find((b) => norm(b.url) === norm(owner)); if (hit?.title) name = hit.title; } catch {}
          err.textContent = T('errKeywordTaken', foldedKw, name); kwInput.focus(); return;
        }
      }
      nextKw = foldedKw;
    }
    try {
      await chrome.bookmarks.update(n.id, changes);
      if (isLink) {
        const next = { ...keywords };
        let changed = false;
        for (const k of Object.keys(next)) if (norm(next[k]) === norm(n.url)) { delete next[k]; changed = true; }
        if (nextKw) { next[nextKw] = changes.url; changed = true; }
        if (changed) {
          try { await chrome.storage.sync.set({ keywords: next }); keywords = next; }
          catch (ex) { err.textContent = String(ex.message || ex); return; }
        }
      }
      toast(T(isLink ? 'toastSaved' : 'toastRenamed')); closeEditor();
    }
    catch (ex) { err.textContent = String(ex.message || ex); }
  });
  [title, url, kwInput].forEach((i) => i && i.addEventListener('input', () => { err.textContent = ''; }));
  wrap.append(card); document.body.append(wrap);
  title.focus(); title.select();
}
function closeEditor() { $('#editor')?.remove(); }

const lastFavIndex = () => barNodes.reduce((m, k, i) => (k.url && k.parentId === BAR_ID ? i : m), -1);
function favOpen(url) {
  if (openUrls.has(norm(url))) return true;
  try { const fu = new URL(url); if (fu.pathname !== '/' || fu.search) return false; return [...openHosts].includes(fu.hostname); } catch { return false; }
}

const countLinks = (n) => (n.children || []).reduce((s, c) => s + (c.url ? 1 : countLinks(c)), 0);

/* ---------- Drag & drop ----------
   Drag tabs, Favorites, Collections, bookmarks and folders to reorder them.
   Drop on a folder or Collection to move it inside; drop a tab to bookmark it there. */
function clearDropMarks() {
  document.querySelectorAll('.drop-before, .drop-after, .drop-into').forEach((n) => n.classList.remove('drop-before', 'drop-after', 'drop-into'));
}
function dragSource(node, info) {
  node.draggable = true;
  node.addEventListener('dragstart', (e) => {
    e.stopPropagation(); drag = info(); node.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', '');
    if (drag.ids?.length > 1) { // several items: dim them all and drag a "N items" badge
      document.querySelectorAll(drag.kind === 'tab' ? '#tabs .selected' : '#space .selected').forEach((x) => x.classList.add('dragging'));
      const b = el('div', 'drag-badge', T(drag.kind === 'tab' ? 'nTabs' : 'nItems', drag.ids.length)); document.body.append(b);
      e.dataTransfer.setDragImage(b, 14, 14); setTimeout(() => b.remove());
    }
  });
  node.addEventListener('dragend', () => {
    document.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging'));
    clearDropMarks(); setTimeout(() => (drag = null), 50);
  });
}
/* mode: 'order' = before/after, 'into' = inside, 'orderInto' = before / inside / after */
function zoneOf(e, node, axis, mode) {
  if (mode === 'into') return 'into';
  const r = node.getBoundingClientRect();
  const p = axis === 'x' ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height;
  if (mode === 'orderInto' && p > 0.25 && p < 0.75) return 'into';
  return p < 0.5 ? 'before' : 'after';
}
function dropTarget(node, { axis = 'y', accepts, mode, onDrop }) {
  const ok = () => drag && accepts(drag);
  node.addEventListener('dragover', (e) => {
    if (!ok()) return;
    e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move';
    const z = zoneOf(e, node, axis, mode(drag));
    if (!node.classList.contains('drop-' + z)) { clearDropMarks(); node.classList.add('drop-' + z); }
  });
  node.addEventListener('dragleave', (e) => { if (!node.contains(e.relatedTarget)) node.classList.remove('drop-before', 'drop-after', 'drop-into'); });
  node.addEventListener('drop', async (e) => {
    if (!ok()) return;
    e.preventDefault(); e.stopPropagation();
    const d = drag, z = zoneOf(e, node, axis, mode(drag));
    drag = null; clearDropMarks();
    try { await onDrop(d, z); } catch (err) { console.warn(err); toast(T('toastCantMove')); }
  });
}
const posOf = (n, z) => (z === 'after' ? n.index + 1 : n.index);
/* Before a move: each source folder's children, in order, so Undo can put them back exactly. */
async function snapshotParents(ids) {
  const parents = new Map();
  for (const id of ids) {
    try { const [n] = await chrome.bookmarks.get(id); if (!parents.has(n.parentId)) parents.set(n.parentId, (await chrome.bookmarks.getChildren(n.parentId)).map((c) => c.id)); } catch {}
  }
  return parents;
}
/* Undo a move: put each source folder back in its old order, the moved items included. */
async function restoreOrder(parents, ids) {
  try {
    await batch(async () => {
      for (const [pid, order] of parents) {
        const here = new Set((await chrome.bookmarks.getChildren(pid)).map((c) => c.id));
        const want = order.filter((id) => here.has(id) || ids.includes(id));
        for (let i = 0; i < want.length; i++) await chrome.bookmarks.move(want[i], { parentId: pid, index: i });
      }
    });
    toast(T('toastRestored'));
  } catch (err) { console.warn(err); toast(T('toastCantMove')); }
}
/* Put the dragged item into parentId at index (end when index is undefined).
   A bookmark is moved; a tab is saved as a new bookmark (a Favorite when asFav). */
async function placeAt(d, parentId, index, asFav = false) {
  const where = index == null ? { parentId } : { parentId, index };
  if (d.kind === 'bm') {
    // Several items: the first goes to the drop spot, each next one right after the one before, keeping their order.
    const ids = (d.ids || [d.id]).filter((id) => id !== parentId);
    const before = await snapshotParents(ids);
    await batch(async () => {
      let prev = null;
      for (const id of ids) {
        if (prev == null) await chrome.bookmarks.move(id, where);
        else { const [p] = await chrome.bookmarks.get(prev); await chrome.bookmarks.move(id, { parentId, index: p.index + 1 }); }
        prev = id;
      }
    });
    // Undo when something left its folder, or several items moved; a plain reorder in place needs none.
    if (ids.length > 1 || [...before.keys()].some((pid) => pid !== parentId)) {
      toast(T(ids.length > 1 ? 'toastMovedN' : 'toastMoved', ids.length), { label: T('undo'), fn: () => restoreOrder(before, ids) });
    }
    return;
  }
  // Tabs: each one becomes a bookmark, in tab order (a Favorite when asFav).
  const tabs = [];
  for (const id of d.ids || [d.id]) { try { tabs.push(await chrome.tabs.get(id)); } catch {} }
  let iconOnly = false;
  if (asFav) {
    const favs = (await chrome.bookmarks.getChildren(BAR_ID)).filter((k) => k.url);
    iconOnly = favs.length > 0 && favs.every((k) => !k.title); // keep the bar icon-only if it already is
  }
  const todo = tabs.filter((t) => savable(t.url) && !(asFav && favMatches(t.url).length));
  if (!todo.length) { toast(T(asFav ? 'toastPinned' : 'toastNothingToSave')); return; }
  const made = [];
  await batch(async () => {
    let i = index;
    for (const t of todo) {
      made.push((await chrome.bookmarks.create({ parentId, ...(i == null ? {} : { index: i++ }), title: iconOnly ? '' : t.title, url: t.url })).id);
    }
  });
  if (made.length === 1) { toast(T(asFav ? 'toastPinned' : 'toastBookmarkSaved')); return; }
  clearTabSel();
  toast(T('toastSavedN', made.length), { label: T('undo'), fn: () => batch(async () => { for (const id of made) { try { await chrome.bookmarks.remove(id); } catch {} } }) });
}
/* Pages worth bookmarking: not an empty new tab or a blank page. */
const savable = (url) => !!url && !/^(chrome|edge|about):\/\/(newtab|new-tab-page)\/?$|^about:blank$/.test(url);

/* ---------- Tabs ---------- */
let tabsNow = [];             // this window's tabs, as last drawn
let groupsNow = {};           // tab groups by id
let tabSel = new Set();       // selected tab ids (⌘/Ctrl+click, Shift+click)
let tabAnchor = null;
let dupExtra = [];            // tabs that repeat a page already open in another tab
async function renderTabs() {
  const tabs = await chrome.tabs.query({ windowId: winId });
  if (tabs.map(noteIcon).some(Boolean)) repaintIcons();
  const groups = Object.fromEntries((await chrome.tabGroups.query({ windowId: winId })).map((g) => [g.id, g]));
  tabsNow = tabs; groupsNow = groups;
  openUrls = new Set(tabs.map((t) => norm(t.url)));
  openHosts = new Set(tabs.map((t) => host(t.url) && new URL(t.url).hostname));
  $('#tabCount').textContent = tabs.length;

  // Duplicates: per page, keep a pinned tab, else the active one, else the first; the rest are extras.
  const byUrl = new Map();
  for (const t of tabs) { const k = norm(t.url || t.pendingUrl); if (!k || !savable(k)) continue; byUrl.set(k, [...(byUrl.get(k) || []), t]); }
  const dupCount = new Map(); dupExtra = [];
  for (const list of byUrl.values()) {
    if (list.length < 2) continue;
    const keep = list.find((t) => t.pinned) || list.find((t) => t.active) || list[0];
    for (const t of list) { dupCount.set(t.id, list.length); if (t !== keep && !t.pinned) dupExtra.push(t); }
  }
  const dupBtn = $('#dupBtn');
  dupBtn.hidden = !dupExtra.length;
  if (dupExtra.length) { dupBtn.textContent = T('closeDupsN', dupExtra.length); dupBtn.title = T('closeDupsTip'); }

  pinMap = await spacePins();
  spaceName = (await pinTarget()).name;
  const pinned = $('#pinned'); pinned.replaceChildren();
  const list = $('#tabs'); list.replaceChildren();
  let curGroup = null, groupBox = null;

  for (const t of tabs) {
    if (t.pinned) {
      const p = el('button', 'pin' + (t.active ? ' active' : '') + (t.discarded ? ' asleep' : '')); p.title = t.title; p.setAttribute('aria-label', t.title);
      p.dataset.tid = t.id;
      p.append(img(t.favIconUrl || favicon(t.url), t.url));
      p.addEventListener('click', () => chrome.tabs.update(t.id, { active: true }));
      p.addEventListener('contextmenu', (e) => { clearTabSel(); showMenu(e, menuForTab(t)); });
      pinned.append(p); continue;
    }
    const row = tabRow(t, dupCount.get(t.id));
    if (t.groupId !== -1 && groups[t.groupId]) {
      if (curGroup !== t.groupId) {
        curGroup = t.groupId; const g = groups[t.groupId];
        groupBox = el('div', 'group' + (g.collapsed ? ' collapsed' : ''));
        groupBox.style.setProperty('--gc', GROUP_COLORS[g.color] || '#9aa0a6');
        const head = el('button', 'group-head'); head.title = T(g.collapsed ? 'expandGroup' : 'collapseGroup');
        const n = tabs.filter((x) => x.groupId === g.id).length;
        head.append(el('span', 'sq'), el('span', 'gt', g.title || T('unnamedGroup')), el('span', 'n', String(n)), ico('caret', 'caret'));
        head.addEventListener('click', () => chrome.tabGroups.update(g.id, { collapsed: !g.collapsed }));
        head.addEventListener('contextmenu', (e) => { clearTabSel(); showMenu(e, menuForGroup(g)); });
        groupBox.append(head, el('div', 'group-tabs'));
        list.append(groupBox);
      }
      groupBox.querySelector('.group-tabs').append(row);
    } else { curGroup = null; list.append(row); }
  }
  paintTabSel();
  paintActivity();
}

/* ---------- Several tabs at once ---------- */
const tabRows = () => [...document.querySelectorAll('#tabs .row[data-tid]')].filter((x) => x.offsetParent !== null);
function paintTabSel() {
  const here = new Set(tabsNow.map((t) => t.id));
  for (const id of tabSel) if (!here.has(id)) tabSel.delete(id); // closed meanwhile
  document.querySelectorAll('#tabs .row[data-tid]').forEach((r) => {
    const on = tabSel.has(+r.dataset.tid); r.classList.toggle('selected', on); r.setAttribute('aria-selected', String(on));
  });
}
function clearTabSel() { if (!tabSel.size && tabAnchor == null) return; tabSel.clear(); tabAnchor = null; paintTabSel(); }
/* Selected tabs in tab-strip order. */
const selTabs = () => tabsNow.filter((t) => tabSel.has(t.id));
function pickTab(e, t) {
  clearSelection(); // one selection at a time: bookmarks or tabs
  const ids = tabRows().map((r) => +r.dataset.tid);
  if (e.shiftKey && tabAnchor != null && ids.includes(tabAnchor)) {
    const a = ids.indexOf(tabAnchor), b = ids.indexOf(t.id);
    if (!(e.metaKey || e.ctrlKey)) tabSel.clear();
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) tabSel.add(ids[i]);
  } else {
    if (tabSel.has(t.id)) tabSel.delete(t.id); else tabSel.add(t.id);
    tabAnchor = t.id;
  }
  paintTabSel();
  if (tabSel.size > 1) toast(T('tabSelCount', tabSel.size));
}
/* Close tabs, with Undo that reopens them in place (and back in their group if it still exists). */
async function closeTabsWithUndo(tabs) {
  if (!tabs.length) return;
  const snap = tabs.map((t) => ({ url: t.url || t.pendingUrl, index: t.index, groupId: t.groupId, pinned: t.pinned }));
  clearTabSel();
  await chrome.tabs.remove(tabs.map((t) => t.id));
  if (tabs.length === 1) return; // one tab: Chrome's own ⌘⇧T is enough
  toast(T('toastClosedN', tabs.length), { label: T('undo'), fn: () => reopenTabs(snap) });
}
async function reopenTabs(snap, group) {
  const made = [];
  for (const s of [...snap].sort((a, b) => a.index - b.index)) {
    try { made.push(await chrome.tabs.create({ windowId: winId, url: s.url, index: s.index, pinned: s.pinned, active: false })); if (!group && s.groupId !== -1) await chrome.tabs.group({ tabIds: made.at(-1).id, groupId: s.groupId }); } catch {}
  }
  if (group && made.length) {
    const gid = await chrome.tabs.group({ tabIds: made.map((t) => t.id), createProperties: { windowId: winId } });
    await chrome.tabGroups.update(gid, { title: group.title, color: group.color });
  }
  toast(T('toastReopened'));
  return made;
}
/* Sleep: Chrome frees the tab's memory; it stays in the tab strip and reloads when you click it.
   The active tab can't sleep. */
async function sleepTabs(tabs) {
  let n = 0;
  for (const t of tabs) { if (t.active || t.discarded) continue; try { await chrome.tabs.discard(t.id); n++; } catch {} }
  clearTabSel();
  toast(n ? T('toastSleptN', n) : T('toastNoSleep'));
}
const sleepOthers = () => sleepTabs(tabsNow.filter((t) => !t.active && !t.pinned && !t.audible));
async function groupTabs(tabs) {
  clearTabSel();
  const gid = await chrome.tabs.group({ tabIds: tabs.map((t) => t.id), createProperties: { windowId: winId } });
  await chrome.tabGroups.update(gid, { collapsed: false });
}
/* Save a tab group as a folder inside the picked folder (or as a new Collection), then close it.
   Undo reopens the group and removes the folder. */
async function saveAndCloseGroup(g, target) {
  const tabs = tabsNow.filter((t) => t.groupId === g.id);
  const name = target.kind === 'new' && target.title ? target.title : g.title || T('unnamedGroup');
  const parentId = target.kind === 'new' ? BAR_ID : target.id;
  const folder = await batch(async () => {
    const f = await chrome.bookmarks.create({ parentId, title: name });
    for (const t of tabs) if (savable(t.url)) await chrome.bookmarks.create({ parentId: f.id, title: t.title, url: t.url });
    return f;
  });
  state.open[folder.id] = true; save(); revealFolder(folder.id);
  const snap = tabs.map((t) => ({ url: t.url || t.pendingUrl, index: t.index, groupId: -1, pinned: false }));
  await chrome.tabs.remove(tabs.map((t) => t.id));
  toast(T('toastGroupSaved', name), { label: T('undo'), fn: async () => {
    await reopenTabs(snap, { title: g.title, color: g.color });
    try { await chrome.bookmarks.removeTree(folder.id); } catch {}
  } });
}
/* ---------- "Save to…": choose where tabs or a tab group go ----------
   A Collection or any folder inside one, Favorites (tabs only), or a new Collection.
   The current Collection is preselected, so Enter saves there right away. Type to filter;
   typing a name that matches nothing offers a new Collection with that name. */
function pickFolder({ heading, sub, favorites, onPick, exclude, iconName, keysLabel, allowNew = true }) {
  closeEditor(); closeMenu();
  const wrap = el('div', 'editor-wrap'); wrap.id = 'editor';
  const card = el('div', 'editor picker'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', heading);
  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico'); icon.append(ico(iconName || 'save'));
  const tt = el('div', 'ed-title'); tt.append(el('b', null, heading), el('span', null, sub));
  const x = iconBtn('close', T('close')); x.type = 'button'; x.addEventListener('click', closeEditor);
  head.append(icon, tt, x);
  const filter = el('input', 'pk-filter'); filter.placeholder = T('pickFilter'); filter.spellcheck = false; filter.setAttribute('aria-label', T('pickFilter'));
  const list = el('div', 'pk-list'); list.setAttribute('role', 'listbox');
  const foot = el('div', 'ed-foot'); foot.append(el('span', null, keysLabel || T('pickKeys')), el('span', null, T('footEsc')));
  card.append(head, filter, list, foot); wrap.append(card); document.body.append(wrap);

  let all = [], rows = [], cur = 0;
  const done = (target) => { closeEditor(); state.lastSaveTo = target.id || null; save(); onPick(target); };
  const go = (i) => { cur = Math.max(0, Math.min(i, rows.length - 1)); rows.forEach((r, k) => { r.classList.toggle('sel', k === cur); r.setAttribute('aria-selected', String(k === cur)); }); rows[cur]?.scrollIntoView({ block: 'nearest' }); };
  function draw() {
    const words = fold(filter.value).split(/\s+/).filter(Boolean);
    const shown = words.length ? all.filter((o) => o.kind !== 'new' && score(words, [[fold(o.path), 1, 0]]).total > 0) : all;
    list.replaceChildren(); rows = [];
    const name = filter.value.trim();
    const opts = [...shown];
    if (allowNew && name && !all.some((o) => o.kind === 'folder' && fold(o.title) === fold(name))) opts.push({ kind: 'new', title: name, label: T('pickNewNamed', name) });
    for (const o of opts) {
      const r = el('div', 'row pk-row' + (o.depth ? ' sub' : '')); r.setAttribute('role', 'option');
      r.style.paddingLeft = 8 + (words.length ? 0 : o.depth || 0) * 16 + 'px';
      r.append(ico(o.kind === 'fav' ? 'star' : o.kind === 'new' ? 'folderAdd' : 'folder', 'ic'));
      if (o.local) r.append(ico('laptop', 'ic'));
      r.append(el('span', 't', o.label || o.title));
      if (words.length && o.depth) r.append(el('span', 'sub', o.path.split(' › ').slice(0, -1).join(' › ')));
      r.addEventListener('click', () => done(o));
      r.addEventListener('mousemove', () => { if (rows[cur] !== r) go(rows.indexOf(r)); });
      list.append(r); rows.push(r);
    }
    if (!rows.length) list.append(el('div', 'empty', T('pickNone')));
    const pre = words.length ? 0 : Math.max(0, opts.findIndex((o) => o.id && o.id === (state.lastSaveTo || state.space)));
    go(pre);
  }
  const jobs = [chrome.bookmarks.getSubTree(BAR_ID).then(([bar]) => ({ bar, local: false }))];
  if (LOCAL_BAR) jobs.push(chrome.bookmarks.getSubTree(LOCAL_BAR).then(([bar]) => ({ bar, local: true })).catch(() => null));
  Promise.all(jobs).then((got) => {
    if (favorites) all.push({ kind: 'fav', id: BAR_ID, title: T('favorites'), path: T('favorites'), depth: 0 });
    const walk = (n, depth, path, local) => {
      for (const c of n.children || []) {
        if (c.url || exclude?.has(c.id)) continue;
        const p = [...path, c.title];
        all.push({ kind: 'folder', id: c.id, title: c.title, path: p.join(' › '), depth, local });
        walk(c, depth + 1, p, local);
      }
    };
    for (const g of got) if (g) walk(g.bar, 0, [], g.local);
    if (allowNew) all.push({ kind: 'new', label: T('pickNew') });
    draw();
  });
  filter.addEventListener('input', draw);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); go(cur + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); go(cur - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); rows[cur]?.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeEditor(); }
  });
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeEditor(); });
  filter.focus();
}
/* A folder and everything inside it, so Move can refuse dropping a folder into itself. */
async function blockedMoveTargets(ids) {
  const block = new Set(ids);
  for (const id of ids) {
    try {
      const [n] = await chrome.bookmarks.getSubTree(id);
      if (n.url) continue;
      const walk = (node) => { block.add(node.id); for (const c of node.children || []) walk(c); };
      walk(n);
    } catch {}
  }
  return block;
}
/* Right-click Move: the same folder picker as Save to…. A folder moves with its contents. */
async function moveBookmarks(ids) {
  const nodes = [];
  for (const id of ids) { try { nodes.push((await chrome.bookmarks.get(id))[0]); } catch {} }
  if (!nodes.length) return;
  const anyFolder = nodes.some((n) => !n.url);
  const block = await blockedMoveTargets(nodes.map((n) => n.id));
  const name = nodes.length > 1 ? T('nItems', nodes.length) : (nodes[0].title || (nodes[0].url ? host(nodes[0].url) : T('folderNamePh')));
  pickFolder({
    heading: T('menuMove'),
    sub: anyFolder ? name + ' · ' + T('moveWithContents') : name,
    favorites: !anyFolder,
    exclude: block,
    iconName: 'move',
    keysLabel: T('pickKeysMove'),
    onPick: async (target) => {
      let parentId = target.id;
      if (target.kind === 'new') {
        const f = await chrome.bookmarks.create({ parentId: BAR_ID, title: target.title || T('newCollectionName') });
        parentId = f.id; state.space = f.id; save();
      }
      if (target.kind === 'fav') parentId = BAR_ID;
      if (block.has(parentId)) { toast(T('toastCantMove')); return; }
      clearSelection();
      await placeAt({ kind: 'bm', id: nodes[0].id, ids: nodes.map((n) => n.id), folder: anyFolder }, parentId);
      if (!isBar(parentId)) revealFolder(parentId);
    },
  });
}
/* Save tabs where the user picked: a folder, Favorites, or a new Collection. */
async function saveTabsTo(tabs, target) {
  const ids = tabs.map((t) => t.id);
  if (target.kind === 'fav') return placeAt({ kind: 'tab', ids }, BAR_ID, lastFavIndex() + 1, true);
  let parentId = target.id;
  if (target.kind === 'new') {
    const f = await chrome.bookmarks.create({ parentId: BAR_ID, title: target.title || T('newCollectionName') });
    parentId = f.id; state.space = f.id; save();
  }
  await placeAt({ kind: 'tab', ids }, parentId);
  revealFolder(parentId);
}
/* Show where things were saved: open the folder (and its parents) in its Collection. */
let pendingReveal = null;
async function revealFolder(id) {
  try {
    let [n] = await chrome.bookmarks.get(id);
    pendingReveal = id;
    if (isBar(n.parentId)) { state.space = n.id; save(); refresh(); return; }
    while (n.parentId && !isBar(n.parentId)) { state.open[n.id] = true; [n] = await chrome.bookmarks.get(n.parentId); }
    state.space = n.id; save(); refresh();
  } catch { pendingReveal = null; }
}
function saveTabsPicker(tabs) {
  pickFolder({
    heading: T('pickSaveTabs'), sub: tabs.length > 1 ? T('nTabs', tabs.length) : tabs[0].title, favorites: true,
    onPick: (target) => { clearTabSel(); saveTabsTo(tabs, target); },
  });
}

/* All open tabs as a new Collection. */
async function tabsToCollection() {
  const tabs = tabsNow.filter((t) => !t.pinned && savable(t.url));
  if (!tabs.length) { toast(T('toastNothingToSave')); return; }
  const date = new Date().toLocaleDateString(chrome.i18n.getUILanguage(), { day: 'numeric', month: 'short' });
  const f = await batch(async () => {
    const f = await chrome.bookmarks.create({ parentId: BAR_ID, title: T('tabsCollectionName', date) });
    for (const t of tabs) await chrome.bookmarks.create({ parentId: f.id, title: t.title, url: t.url });
    return f;
  });
  state.space = f.id; save(); refresh();
  toast(T('toastSavedTo', f.title), { label: T('undo'), fn: () => chrome.bookmarks.removeTree(f.id) });
}
function menuForTab(t) {
  if (tabSel.size > 1 && tabSel.has(t.id)) {
    const tabs = selTabs(), n = tabs.length, items = [];
    items.push({ icon: 'save', label: T('menuSaveNTo', n), fn: () => saveTabsPicker(tabs) });
    items.push({ icon: 'group', label: T('menuGroupN', n), fn: () => groupTabs(tabs) });
    items.push({ icon: 'moon', label: T('menuSleepN', n), fn: () => sleepTabs(tabs) });
    items.push('-', { icon: 'close', label: T('menuCloseN', n), danger: true, fn: () => closeTabsWithUndo(tabs) });
    return items;
  }
  clearTabSel();
  const items = [{ icon: 'save', label: T('menuSaveTo'), fn: () => saveTabsPicker([t]) }];
  if (savable(t.url || t.pendingUrl)) items.push({ icon: 'clock', label: T('menuReadLater'), fn: () => addReading(t) });
  if (!t.active && !t.discarded) items.push({ icon: 'moon', label: T('menuSleep'), fn: () => sleepTabs([t]) });
  items.push({ icon: 'moon', label: T('menuSleepOthers'), fn: sleepOthers });
  if (dupExtra.length) items.push({ icon: 'copy', label: T('closeDupsN', dupExtra.length), fn: () => closeTabsWithUndo(dupExtra) });
  if (t.pinned) items.push(actItem(t.url));
  items.push('-', { icon: 'close', label: T('closeTab'), danger: true, fn: () => chrome.tabs.remove(t.id) });
  return items;
}
function menuForGroup(g) {
  const tabs = () => tabsNow.filter((t) => t.groupId === g.id);
  return [
    { icon: 'save', label: T('menuSaveGroupTo'), fn: () => pickFolder({ heading: T('pickSaveGroup'), sub: T('pickGroupSub', g.title || T('unnamedGroup'), tabs().length), onPick: (target) => saveAndCloseGroup(g, target) }) },
    { icon: 'moon', label: T('menuSleepGroup'), fn: () => sleepTabs(tabs()) },
    { icon: 'group', label: T('menuUngroup'), fn: () => chrome.tabs.ungroup(tabs().map((t) => t.id)) },
    '-',
    { icon: 'close', label: T('menuCloseGroup'), danger: true, fn: () => closeTabsWithUndo(tabs()) },
  ];
}
function tabsMenu(e) {
  const items = [];
  if (dupExtra.length) items.push({ icon: 'copy', label: T('closeDupsN', dupExtra.length), fn: () => closeTabsWithUndo(dupExtra) });
  items.push({ icon: 'moon', label: T('menuSleepOthers'), fn: sleepOthers });
  items.push({ icon: 'folderAdd', label: T('menuTabsToCol'), fn: tabsToCollection });
  items.push({ icon: actAllOff ? 'bell' : 'bellOff', label: T(actAllOff ? 'menuActAllOn' : 'menuActAllOff'), fn: async () => {
    actAllOff = !actAllOff;
    try { await chrome.storage.sync.set({ actAllOff }); } catch {}
    toast(T(actAllOff ? 'toastActAllOff' : 'toastActAllOn')); paintActivity();
  } });
  showMenu(e, items);
}

/* ---------- News on tabs: unread counts and new-activity dots (1.10) ----------
   background.js keeps, per tab, the title and the count you last saw. A count shows when it went up since;
   a dot (Favorites and pinned tabs only) when the title or favicon changed in the background. */
function actOf(t, loose) {
  const a = t && tabAct[t.id];
  if (!a || actAllOff || actOff[host(t.url)]) return null;
  const c = parseCount(a.t, { strict: !loose }); // ordinary tabs: only a count at the start of the title
  if (c && c > (a.s || 0)) return { n: c };
  return loose && a.f ? { dot: true } : null;
}
/* The tabs a Favorite tile stands for: the same page, or any page of the site for a home-page Favorite. */
function favTabs(url) {
  let fu; try { fu = new URL(url); } catch { return []; }
  const home = (fu.pathname === '/' || !fu.pathname) && !fu.search;
  return tabsNow.filter((t) => {
    if (norm(t.url) === norm(url)) return true;
    try { return home && new URL(t.url).hostname === fu.hostname; } catch { return false; }
  });
}
function favView(url) { return favTabs(url).some((t) => t.active); } // the active tab of this window
function setAct(node, info, tile) {
  const key = info ? String(info.n || 'dot') : '';
  const old = node.querySelector(':scope > .act');
  if ((old ? old.dataset.k : '') === key) return;
  old?.remove();
  const text = info ? (info.n ? T('actUnread', info.n > 99 ? '99+' : info.n) : T('actNew')) : '';
  if (tile) {
    if (node.dataset.label == null) node.dataset.label = node.getAttribute('aria-label') || '';
    node.setAttribute('aria-label', node.dataset.label + (text ? ' · ' + text : ''));
  }
  if (!info) return;
  const b = el('span', 'act ' + (info.n ? 'act-badge' : 'act-dot'), info.n ? (info.n > 99 ? '99+' : String(info.n)) : null);
  b.dataset.k = key; b.title = text;
  if (!tile) b.setAttribute('aria-label', text);
  const acts = !tile && node.querySelector(':scope > .acts');
  if (acts) node.insertBefore(b, acts); else node.append(b);
}
function paintActivity() {
  const byId = new Map(tabsNow.map((t) => [t.id, t]));
  document.querySelectorAll('#favs .fav-tile[data-url]').forEach((tile) => {
    let best = null;
    for (const t of favTabs(tile.dataset.url)) { const x = actOf(t, true); if (x && (!best || (x.n || 0) > (best.n || 0))) best = x; }
    setAct(tile, best, true);
  });
  document.querySelectorAll('#pinned .pin[data-tid]').forEach((p) => setAct(p, actOf(byId.get(+p.dataset.tid), true), true));
  document.querySelectorAll('#tabs .row[data-tid]').forEach((r) => setAct(r, actOf(byId.get(+r.dataset.tid), false), false));
}
/* Right-click item on a Favorite or pinned tab: badges for this site on or off. */
function actItem(url) {
  const h = host(url), off = !!actOff[h];
  return { icon: off ? 'bell' : 'bellOff', label: T(off ? 'menuActOn' : 'menuActOff'), fn: async () => {
    if (off) delete actOff[h]; else actOff[h] = true;
    try { await chrome.storage.sync.set({ actOff }); } catch {}
    toast(T(off ? 'toastActOn' : 'toastActOff', h)); paintActivity();
  } };
}

/* Pin = bookmark in the current Space (or a Favorite on the Bookmarks Bar).
   A Favorite whose link is a site's home page (e.g. soundcloud.com/) counts for every page of that site. */
let pinMap = new Map();   // norm(url) -> [bookmark ids] inside the current Space
let favList = [];         // Favorites: links on the main bar, then the local bar
async function pinTarget() {
  if (state.space) { try { const [f] = await chrome.bookmarks.get(state.space); return { id: f.id, name: f.title }; } catch {} }
  return { id: BAR_ID, name: 'Favorites' };
}
async function spacePins() {
  const mainFavs = (await chrome.bookmarks.getChildren(BAR_ID)).filter((n) => n.url);
  const localFavs = LOCAL_BAR ? (await chrome.bookmarks.getChildren(LOCAL_BAR)).filter((n) => n.url) : [];
  favList = [...mainFavs, ...localFavs];
  const { id } = await pinTarget(); const map = new Map();
  if (isBar(id)) return map;
  const walk = (n) => { if (n.url) { const k = norm(n.url); map.set(k, [...(map.get(k) || []), n.id]); } (n.children || []).forEach(walk); };
  walk((await chrome.bookmarks.getSubTree(id))[0]);
  return map;
}
function favMatches(url) {
  let u; try { u = new URL(url); } catch { return []; }
  return favList.filter((f) => {
    if (norm(f.url) === norm(url)) return true;
    try { const fu = new URL(f.url); return (fu.pathname === '/' || fu.pathname === '') && !fu.search && fu.hostname === u.hostname; } catch { return false; }
  });
}
/* ★ = Favorite (icon on top, a bookmark directly on the Bookmarks Bar).
   ＋/✓ = saved in the current Space (bookmark inside the Space folder). Both are toggles. */
const spaceIds = (url) => pinMap.get(norm(url)) || [];
async function toggleFav(t) {
  const hits = favMatches(t.url);
  if (hits.length) {
    for (const f of hits) { try { await chrome.bookmarks.remove(f.id); } catch {} }
    toast(T('toastUnpinned'));
    return;
  }
  const kids = await chrome.bookmarks.getChildren(BAR_ID);
  const lastFav = kids.reduce((m, k, i) => (k.url ? i : m), -1);
  const favs = kids.filter((k) => k.url);
  const iconOnly = favs.length > 0 && favs.every((k) => !k.title); // keep the bar icon-only if it already is
  await chrome.bookmarks.create({ parentId: BAR_ID, index: lastFav + 1, title: iconOnly ? '' : t.title, url: t.url });
  toast(T('toastPinned'));
}
async function toggleSpace(t) {
  const target = await pinTarget(); if (isBar(target.id)) return;
  const ids = spaceIds(t.url);
  if (ids.length) {
    for (const id of ids) { try { await chrome.bookmarks.remove(id); } catch {} }
    toast(T('toastRemovedFrom', target.name));
  } else {
    await chrome.bookmarks.create({ parentId: target.id, title: t.title, url: t.url });
    toast(T('toastSavedTo', target.name));
  }
}
let spaceName = '';

function tabRow(t, dups) {
  const isFav = favMatches(t.url).length > 0;
  const inSpace = spaceIds(t.url).length > 0;
  const r = el('div', 'row' + (t.active ? ' active' : '') + (isFav || inSpace ? ' is-pinned' : '') + (t.discarded ? ' asleep' : ''));
  r.dataset.tid = t.id;
  r.title = t.discarded ? T('asleepTip', t.url) : t.url;
  r.append(img(t.favIconUrl || favicon(t.url), t.url), el('span', 't', t.title || host(t.url)));
  if (t.discarded) { const z = el('span', 'zz'); z.append(ico('moon')); z.title = T('asleep'); r.append(z); }
  if (dups) { const b = el('span', 'dup', '×' + dups); b.title = T('dupTip', dups); r.append(b); }
  const acts = el('span', 'acts');
  const sp = iconBtn(inSpace ? 'colOn' : 'colAdd', T(inSpace ? 'removeFromCol' : 'saveToCol', spaceName), { on: inSpace });
  sp.addEventListener('click', (e) => { e.stopPropagation(); toggleSpace(t); });
  if (!state.space) sp.hidden = true;
  const star = iconBtn('star', T(isFav ? 'unpinFav' : 'pinFav'), { on: isFav, filled: isFav });
  star.addEventListener('click', (e) => { e.stopPropagation(); toggleFav(t); });
  const x = iconBtn('close', T('closeTab'));
  x.addEventListener('click', (e) => { e.stopPropagation(); chrome.tabs.remove(t.id); });
  acts.append(sp, star, x); r.append(acts);
  r.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) { e.preventDefault(); pickTab(e, t); return; }
    clearTabSel(); chrome.tabs.update(t.id, { active: true });
  });
  r.addEventListener('auxclick', (e) => { if (e.button === 1) chrome.tabs.remove(t.id); });
  r.addEventListener('contextmenu', (e) => showMenu(e, menuForTab(t)));

  // drag to reorder tabs (joining the target's group), or onto a Favorite, Collection or folder to bookmark it;
  // dragging a selected tab takes the whole selection along
  dragSource(r, () => {
    if (!tabSel.has(t.id)) clearTabSel();
    return { kind: 'tab', id: t.id, ids: tabSel.size > 1 ? selTabs().map((x) => x.id) : [t.id] };
  });
  dropTarget(r, { accepts: (d) => d.kind === 'tab' && !d.ids.includes(t.id), mode: () => 'order',
    onDrop: async (d, z) => {
      // the first goes before/after this tab, each next one right after the one before
      let prev = null;
      for (const id of d.ids) {
        const src = await chrome.tabs.get(id);
        let index;
        if (prev == null) { const cur = await chrome.tabs.get(t.id); index = cur.index + (z === 'after' ? 1 : 0); if (src.index < index) index -= 1; }
        else { const p = await chrome.tabs.get(prev); index = src.index < p.index ? p.index : p.index + 1; }
        await chrome.tabs.move(id, { index });
        prev = id;
      }
      if (t.groupId !== -1) await chrome.tabs.group({ tabIds: d.ids, groupId: t.groupId });
      else { const grouped = []; for (const id of d.ids) { if ((await chrome.tabs.get(id)).groupId !== -1) grouped.push(id); } if (grouped.length) await chrome.tabs.ungroup(grouped); }
      clearTabSel();
    } });
  return r;
}

/* ---------- Search ----------
   Fuzzy matching, scopes and time words live in query.js (pure, tested).
   Fuzzy: every word you type must match the title, site, folder path or link, in any order,
   ignoring accents (ke hoach finds Kế hoạch), allowing a typo in longer words, or letters in order (gdoc → Google Docs). */
/* Title with the matched words marked. */
function marked(text, hits) {
  const span = el('span', 't'); const chars = (text || '').split('');
  const on = new Array(chars.length).fill(false);
  for (const [at, len] of hits || []) for (let i = at; i < at + len && i < on.length; i++) on[i] = true;
  let buf = '', cur = false;
  const flush = () => { if (!buf) return; span.append(cur ? el('mark', null, buf) : document.createTextNode(buf)); buf = ''; };
  chars.forEach((c, i) => { if (on[i] !== cur) { flush(); cur = on[i]; } buf += c; });
  flush(); return span;
}
let bmIndex = null; // every bookmark link, built on first search, dropped when bookmarks change
let folderIndex = null; // folders in that same walk: full path from the root, and how many links inside
const joinPath = (nodes) => nodes.map((a) => a.title).filter(Boolean).join(' › ');
async function bookmarkIndex() {
  if (bmIndex) return bmIndex;
  const links = [], folders = [];
  // ancestors: every folder from the Chrome root (Bookmarks bar, Other bookmarks, …) down to the parent
  const walk = (n, ancestors) => {
    if (n.url) {
      const p = joinPath(ancestors);
      const searchPath = joinPath(ancestors.filter((a) => !isBar(a.id)));
      links.push({ id: n.id, title: n.title, url: n.url, path: p, ancestors: ancestors.map((a) => a.id), f: [foldKeep(n.title), fold(host(n.url)), fold(searchPath), fold(n.url)] });
      return;
    }
    const chain = n.id === '0' ? [] : [...ancestors, { id: n.id, title: n.title || '' }];
    if (n.parentId && n.parentId !== '0') {
      const full = joinPath(chain);
      folders.push({ id: n.id, title: n.title || '', path: full, linkCount: countLinks(n), f: [foldKeep(n.title || ''), '', fold(full), ''] });
    }
    const next = n.id === '0' ? [] : chain;
    for (const c of n.children || []) walk(c, next);
  };
  walk((await chrome.bookmarks.getTree())[0], []);
  folderIndex = folders;
  return (bmIndex = links);
}
/* Folders whose own name matches, each with a few links that live inside it.
   A link is listed under the deepest matching folder, so a parent and a child don't both repeat it. */
const CHILD_CAP = 5;
function folderGroups(words, links, histByUrl, cap) {
  if (!words.length || !folderIndex || cap <= 0) return { groups: [], matched: new Set(), rows: 0 };
  const hits = [];
  for (const it of folderIndex) {
    const sc = score(words, [[it.f[0], 3, 0]]);
    if (!sc.total) continue;
    hits.push({ it, hits: sc.hits || [], total: sc.total });
  }
  hits.sort((a, b) => b.total - a.total);
  const matched = new Set(hits.map((h) => h.it.id));
  const now = Date.now();
  const groups = [];
  let rows = 0;
  for (const h of hits) {
    if (rows >= cap) break;
    rows++;
    const owned = links.filter((b) => [...b.ancestors].reverse().find((id) => matched.has(id)) === h.it.id);
    const kids = owned.map((it) => {
      const sc = score(words, [[it.f[0], 3, 0], [it.f[1], 2, 1], [it.f[3], 1, 3]]);
      return { it, hits: sc.hits || [], total: (sc.total || 0.01) * boost(sigOfBm(it, histByUrl), now) };
    }).sort((a, b) => b.total - a.total).slice(0, Math.min(CHILD_CAP, cap - rows));
    rows += kids.length;
    groups.push({ it: h.it, hits: h.hits, kids });
  }
  return { groups, matched, rows };
}
const fieldsOf = (f) => [[f[0], 3, 0], [f[1], 2, 1], [f[2], 1.5, 2], [f[3], 1, 3]];
let histOK = null; // has the user granted the optional "history" permission?
async function historyAllowed() {
  if (histOK == null) { try { histOK = await chrome.permissions.contains({ permissions: ['history'] }); } catch { histOK = false; } }
  return histOK;
}
const histStore = new Map(); // range key → { at, list }, kept 30 s
function clearHistCache() { histStore.clear(); }
async function historyList(range) {
  const key = range ? String(chips.time || range.start) : '90';
  const hit = histStore.get(key);
  if (hit && Date.now() - hit.at < 30000) return hit.list;
  const query = { text: '', startTime: range ? range.start : Date.now() - 90 * 864e5, maxResults: range ? 5000 : 3000 };
  if (range) query.endTime = range.end;
  const hs = await chrome.history.search(query);
  const list = hs.map((h) => ({ h, f: [foldKeep(h.title), fold(host(h.url)), '', fold(h.url)] }));
  histStore.set(key, { at: Date.now(), list });
  return list;
}
let sel = 0, items = [], searchSeq = 0;
let menuMode = false, hintKind = null;

function rankHits(list, words, sigOf) {
  const now = Date.now();
  const out = [];
  for (const it of list) {
    const sc = words.length ? score(words, fieldsOf(it.f)) : { total: 0, hits: [] };
    let total = sc.total;
    if (words.length && !total && (it.floor || it.chrome)) total = 1; // Chrome's own matcher, ranked last
    if (!total) continue;
    out.push({ it, hits: sc.hits || [], total: total * boost(sigOf(it), now) });
  }
  out.sort((a, b) => b.total - a.total);
  return out;
}
const sigOfTab = (it) => ({ last: it.t.lastAccessed || 0 });
function sigOfBm(it, histByUrl) {
  const o = opens[norm(it.url)];
  const h = histByUrl.get(norm(it.url));
  return { visits: h?.visitCount || 0, typed: h?.typedCount || 0, last: h?.lastVisitTime || o?.[1] || 0, opens: o?.[0] || 0, bookmarked: true };
}
const sigOfHist = (it, bmNorms) => ({
  visits: it.h.visitCount || 0, typed: it.h.typedCount || 0, last: it.h.lastVisitTime || 0, bookmarked: bmNorms.has(norm(it.h.url)),
});
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtSpan(range) {
  const a = new Date(range.start), b = new Date(range.end - 1);
  const vi = document.documentElement.lang === 'vi';
  const one = (d) => vi ? d.getDate() + '/' + (d.getMonth() + 1) : MONTHS[d.getMonth()] + ' ' + d.getDate();
  return one(a) + ' – ' + one(b);
}
function histLine(h) {
  const lang = document.documentElement.lang === 'vi' ? 'vi' : 'en';
  const n = h.visitCount || 0;
  return host(h.url) + ' · ' + whenLabel(h.lastVisitTime, lang) + ' · ' + T(n === 1 ? 'visitOne' : 'visitMany', n);
}
function bindResult(box, row, act, extra) {
  items.push(Object.assign({ row, act }, extra));
  row.addEventListener('click', (e) => act({ background: !!(e.metaKey || e.ctrlKey || e.button === 1) }));
  row.addEventListener('auxclick', (e) => { if (e.button === 1) { e.preventDefault(); act({ background: true }); } });
  box.append(row);
}
function keyLine(parts) {
  const line = el('div', 'res-keys');
  parts.forEach((p, i) => {
    if (i) line.append(el('span', 'res-dot', '·'));
    line.append(el('kbd', 'kbd-pill', p.keys), document.createTextNode(p.label));
  });
  return line;
}
function highlight() {
  items.forEach((it, i) => it.row.classList.toggle('sel', i === sel));
  items[sel]?.row.scrollIntoView({ block: 'nearest' });
  const box = $('#results');
  box.querySelector('.res-keys')?.remove();
  if (hintKind === 'menu') box.append(keyLine([
    { keys: '↑ ↓', label: T('keyChoose') },
    { keys: 'Tab', label: T('keyUse') },
    { keys: 'Esc', label: T('keyClose') },
  ]));
  else if (hintKind === 'kw' && items[sel]?.kw) box.append(keyLine([
    { keys: '↵', label: T('keyOpen', items[sel].kwTitle) },
    { keys: isMac ? '⌘↵' : 'Ctrl↵', label: T('keyBackground') },
  ]));
  else if (chips.scope || chips.time) box.append(keyLine([
    { keys: '⌫', label: T('keyRemoveChip') },
    { keys: 'Esc', label: T('keyClearAll') },
  ]));
}
const capWord = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
function chipLabel(kind, value) {
  if (kind === 'time') return capWord(T('time_' + value));
  if (value === 'bm') return T('resBookmarks');
  if (value === 'ls') return T('resHistory');
  return T('openTabs');
}
function chipIcon(kind, value) {
  if (kind === 'time') return 'calendar';
  return value === 'bm' ? 'save' : value === 'ls' ? 'clock' : 'tab';
}
function renderChips() {
  const input = $('#q');
  document.querySelectorAll('.search .q-chip').forEach((n) => n.remove());
  const nodes = [];
  for (const kind of ['scope', 'time']) {
    if (!chips[kind]) continue;
    const label = chipLabel(kind, chips[kind]);
    const s = el('span', 'q-chip');
    s.append(ico(chipIcon(kind, chips[kind])), el('span', null, label));
    const x = el('button'); x.type = 'button';
    x.setAttribute('aria-label', T('chipRemove', label));
    x.append(ico('close'));
    x.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      chips[kind] = null; chipText[kind] = '';
      renderChips(); search($('#q').value); $('#q').focus();
    });
    s.append(x); nodes.push(s);
  }
  if (nodes.length) input.before(...nodes);
  const kbd = $('#kbd');
  if (kbd) kbd.hidden = !!(chips.scope || chips.time || input.value);
}
const joinBack = (raw, rest) => (raw ? (rest ? raw + ' ' + rest : raw) : rest);
/* Pull scope and time phrases out of the box and into chips. Loops so a paste can make both. */
function takeChips(text, done) {
  let value = text, took = false;
  for (let n = 0; n < 4; n++) {
    const parsed = parseQuery(value, { done, suppressed });
    if (!parsed.scope && !parsed.time) return Object.assign(parsed, { rest: value, took });
    took = true;
    if (parsed.scope) { chips.scope = parsed.scope; chipText.scope = parsed.scopeText; }
    if (parsed.time) { chips.time = parsed.time; chipText.time = parsed.timeText; }
    value = parsed.rest;
  }
  return { scope: null, time: null, rest: value, pending: false, took };
}
function onQueryInput() {
  if (libOn) { renderLibrary(); return; }
  const q = $('#q');
  const parsed = takeChips(q.value, false);
  if (parsed.took) q.value = parsed.rest;
  renderChips();
  search(q.value);
}
function fillExample(text) { const q = $('#q'); q.value = text; q.focus(); onQueryInput(); }
async function chooseScope(id) {
  const q = $('#q');
  q.value = '';
  chips.scope = id;
  chipText.scope = id === 'bm' ? '@bm' : id === 'ls' ? '@ls' : '@tab';
  renderChips();
  await search('');
  if (id === 'ls' && !(await historyAllowed())) { const hr = $('#results .hist-toggle'); if (hr) toggleHistGuide(hr); }
  q.focus();
}
function chooseTime(key) {
  chips.time = key; chipText.time = T('time_' + key);
  $('#q').value = ''; renderChips(); search(''); $('#q').focus();
}
async function renderScopeMenu(box, seq, typed) {
  const [tabs, bms, histOn] = await Promise.all([
    chrome.tabs.query({ windowId: winId }), bookmarkIndex(), historyAllowed(),
  ]);
  if (seq !== searchSeq) return;
  menuMode = true; hintKind = 'menu';
  $('#main').hidden = true; box.hidden = false; box.replaceChildren(); items = []; sel = 0;
  const rows = [
    { id: 'tab', token: '@tab', aliases: ['@tab', '@tabs'], icon: 'tab', label: T('openTabs'), sub: T('scopeTabSub', tabs.length) },
    { id: 'bm', token: '@bm', aliases: ['@bm', '@bookmark', '@bookmarks'], icon: 'save', label: T('resBookmarks'), sub: T('scopeBmSub', bms.length) },
    { id: 'ls', token: '@ls', aliases: ['@ls', '@history', '@lichsu'], icon: 'clock', label: T('resHistory'), sub: histOn ? T('scopeLsSub') : T('scopeLsOff') },
  ].filter((s) => typed === '@' || s.aliases.some((a) => a.startsWith(typed)));
  box.append(el('h4', null, T('scopeHead')));
  for (const s of rows) {
    const r = el('div', 'row');
    r.append(ico(s.icon, 'ic'), el('span', 'scope-key', s.token), el('span', 't', s.label), el('span', 'scope-n', s.sub));
    bindResult(box, r, () => chooseScope(s.id));
  }
  box.append(el('h4', null, T('timeHead')));
  const times = el('div', 'time-chips');
  for (const key of ['today', 'yesterday', 'thisWeek', 'lastWeek', 'thisMonth', 'lastMonth', 'd7', 'd30']) {
    const b = el('button', 'chip', T('time_' + key)); b.type = 'button';
    b.addEventListener('click', () => chooseTime(key));
    times.append(b);
  }
  box.append(times, el('h4', null, T('examplesHead')));
  for (const n of [1, 2, 3]) {
    const r = el('div', 'row two');
    const tt = el('span', 't', T('ex' + n)); tt.append(el('div', 'path', T('ex' + n + 'Sub')));
    r.append(ico('search', 'ic'), tt);
    bindResult(box, r, () => fillExample(T('ex' + n)));
  }
  highlight();
}
function histToggleRow(box, histOn) {
  if (!chrome.permissions) return;
  const hr = el('div', 'row hist-toggle'); hr.setAttribute('role', 'switch'); hr.setAttribute('aria-checked', String(histOn));
  hr.append(ico('history', 'ic'), el('span', 't', T('histToggle')), el('span', 'switch' + (histOn ? ' on' : '')));
  bindResult(box, hr, () => toggleHistGuide(hr));
}
async function search(text) {
  if (libOn) return;
  const box = $('#results'); const seq = ++searchSeq;
  const raw = String(text || '');
  const pending = parseQuery(raw, { suppressed }).pending && !chips.scope;
  if (!raw.trim() && !chips.scope && !chips.time) {
    menuMode = false; hintKind = null; box.hidden = true; $('#main').hidden = false; return;
  }
  if (pending) { await renderScopeMenu(box, seq, fold(raw.trim())); return; }

  const scope = chips.scope || (chips.time ? 'ls' : null);
  const range = chips.time ? timeRange(chips.time) : null;
  const words = fold(raw).split(/\s+/).filter(Boolean);
  const kw = (!chips.scope && !chips.time) ? resolveKeyword(raw, keywords) : null;
  const histOn = await historyAllowed();
  if (seq !== searchSeq) return;

  let histByUrl = new Map(), histCands = [];
  if (histOn && scope !== 'tab') {
    const idx90 = await historyList(null);
    for (const x of idx90) histByUrl.set(norm(x.h.url), x.h);
    if (!scope || scope === 'ls') {
      const base = range ? await historyList(range) : idx90;
      let extra = [];
      if (raw.trim().length >= 3) {
        const query = { text: raw.trim(), startTime: range?.start ?? 0, maxResults: 100 };
        if (range?.end != null) query.endTime = range.end;
        try { extra = await chrome.history.search(query); } catch { extra = []; }
      }
      const map = new Map();
      for (const x of base) map.set(norm(x.h.url), x);
      for (const h of extra) {
        const k = norm(h.url), prev = map.get(k);
        if (prev) prev.chrome = true;
        else map.set(k, { h, f: [foldKeep(h.title), fold(host(h.url)), '', fold(h.url)], floor: true });
      }
      histCands = [...map.values()];
    }
  }
  if (seq !== searchSeq) return;

  const capT = scope ? 50 : 8, capB = scope ? 50 : 25, capH = scope ? 50 : 8;
  let tabHits = [], bmHits = [], histHits = [], kwBm = null;
  if (kw) kwBm = (await bookmarkIndex()).find((b) => norm(b.url) === norm(kw.url)) || null;
  if (!scope || scope === 'tab') {
    const tabs = (await chrome.tabs.query({ windowId: winId })).sort((a, b) => a.index - b.index)
      .map((t) => ({ t, f: [foldKeep(t.title), fold(host(t.url || t.pendingUrl)), '', fold(t.url || t.pendingUrl)] }));
    if (!words.length && scope === 'tab') tabHits = tabs.slice(0, 50).map((it) => ({ it, hits: [] }));
    else if (words.length) tabHits = rankHits(tabs, words, sigOfTab).slice(0, capT);
  }
  let bmGroups = [];
  if (!scope || scope === 'bm') {
    const bms = await bookmarkIndex();
    if (!words.length && scope === 'bm') {
      const recent = await chrome.bookmarks.getRecent(20);
      const byId = new Map(bms.map((b) => [b.id, b]));
      bmHits = recent.filter((n) => n.url).map((n) => byId.get(n.id)).filter(Boolean).slice(0, 50).map((it) => ({ it, hits: [] }));
    } else if (words.length) {
      const grouped = folderGroups(words, bms, histByUrl, capB);
      bmGroups = grouped.groups;
      const shown = new Set(bmGroups.flatMap((g) => g.kids.map((k) => k.it.id)));
      bmHits = rankHits(bms, words, (it) => sigOfBm(it, histByUrl)).filter((h) => {
        if (shown.has(h.it.id)) return false;
        if (!h.it.ancestors?.some((id) => grouped.matched.has(id))) return true;
        return score(words, [[h.it.f[0], 3, 0], [h.it.f[1], 2, 1], [h.it.f[3], 1, 3]]).total > 0;
      }).slice(0, Math.max(0, capB - grouped.rows));
    }
  }
  if (histOn && (!scope || scope === 'ls')) {
    if (!scope) {
      const seen = new Set([
        ...tabHits.map((r) => norm(r.it.t.url)),
        ...bmHits.map((r) => norm(r.it.url)),
        ...bmGroups.flatMap((g) => g.kids.map((k) => norm(k.it.url))),
      ]);
      histCands = histCands.filter((x) => !seen.has(norm(x.h.url)));
    }
    const bmNorms = new Set((await bookmarkIndex()).map((b) => norm(b.url)));
    if (!words.length && scope === 'ls') {
      histCands.sort((a, b) => (b.h.lastVisitTime || 0) - (a.h.lastVisitTime || 0));
      histHits = histCands.slice(0, 50).map((it) => ({ it, hits: [] }));
    } else if (words.length && (scope === 'ls' || raw.trim().length > 1)) {
      histHits = rankHits(histCands, words, (it) => sigOfHist(it, bmNorms)).slice(0, capH);
    }
  }
  if (seq !== searchSeq) return;

  menuMode = false; hintKind = kwBm ? 'kw' : null;
  $('#main').hidden = true; box.hidden = false; box.replaceChildren(); items = []; sel = 0;
  if (scope === 'ls' && !histOn) {
    box.append(el('p', 'hist-needed', T('histNeeded')));
    histToggleRow(box, false);
    highlight();
    return;
  }
  if (kwBm) {
    box.append(el('h4', null, T('resKeyword')));
    const r = el('div', 'row two kw');
    const title = kwBm.title || host(kwBm.url);
    const tt = el('span', 't', title);
    tt.append(el('div', 'path', kw.url.includes('%s') ? kw.target.replace(/^https?:\/\//, '') : (kwBm.path || host(kwBm.url))));
    const pill = el('span', 'kw-pill'); pill.append(ico('key'), document.createTextNode(kw.keyword));
    r.append(img(favicon(kwBm.url), kwBm.url), tt, pill, el('kbd', 'kbd-pill', '↵'));
    bindResult(box, r, (opts) => { noteOpen(kwBm.url); openUrl(kw.target, { background: !!opts?.background }); clearSearch(); }, { kw: true, kwTitle: title });
  }
  if ((!scope || scope === 'tab') && tabHits.length) {
    box.append(el('h4', null, T('openTabs')));
    for (const { it: { t }, hits } of tabHits) {
      const r = el('div', 'row');
      r.append(img(t.favIconUrl || favicon(t.url || t.pendingUrl), t.url || t.pendingUrl), marked(t.title || host(t.url), hits), el('span', 'sub', T('resSwitch')));
      bindResult(box, r, (opts) => { if (!opts?.background) chrome.tabs.update(t.id, { active: true }); clearSearch(); });
    }
  }
  if ((!scope || scope === 'bm') && (bmGroups.length || bmHits.length)) {
    box.append(el('h4', null, T('resBookmarks')));
    for (const g of bmGroups) {
      const r = el('div', 'row two folder-hit');
      const tt = marked(g.it.title, g.hits);
      const where = [g.it.path, T('nItems', g.it.linkCount)].filter(Boolean).join(' · ');
      tt.append(el('div', 'path', where));
      r.title = g.it.path;
      r.append(ico('folder', 'ic'), tt);
      bindResult(box, r, () => { revealFolder(g.it.id); clearSearch(); });
      for (const { it: b, hits } of g.kids) {
        const c = el('div', 'row two in-folder');
        const ct = marked(b.title || host(b.url), b.title ? hits : []);
        ct.append(el('div', 'path', host(b.url)));
        c.append(img(favicon(b.url), b.url), ct);
        bindResult(box, c, (opts) => { noteOpen(b.url); openUrl(b.url, { background: !!opts?.background }); clearSearch(); });
      }
    }
    for (const { it: b, hits } of bmHits) {
      const r = el('div', 'row two');
      const tt = marked(b.title || host(b.url), b.title ? hits : []);
      tt.append(el('div', 'path', b.path || host(b.url)));
      r.append(img(favicon(b.url), b.url), tt);
      bindResult(box, r, (opts) => { noteOpen(b.url); openUrl(b.url, { background: !!opts?.background }); clearSearch(); });
    }
  }
  if (histOn && (!scope || scope === 'ls') && (histHits.length || (scope === 'ls' && chips.time))) {
    const label = chips.time && range ? T('resInRange', T('time_' + chips.time), fmtSpan(range), histHits.length) : T('resHistory');
    box.append(el('h4', null, label));
    for (const { it: { h }, hits } of histHits) {
      const r = el('div', 'row two');
      const tt = marked(h.title || host(h.url), h.title ? hits : []);
      tt.append(el('div', 'path', histLine(h)));
      r.append(img(favicon(h.url), h.url), tt);
      bindResult(box, r, (opts) => { noteOpen(h.url); openUrl(h.url, { background: !!opts?.background }); clearSearch(); });
    }
  }
  if (!scope) {
    const looksUrl = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(raw.trim());
    const goUrl = looksUrl ? (/^https?:/.test(raw) ? raw.trim() : 'https://' + raw.trim()) : 'https://www.google.com/search?q=' + encodeURIComponent(raw);
    box.append(el('h4', null, T(looksUrl ? 'resOpenUrl' : 'resWeb')));
    const r = el('div', 'row'); r.append(ico(looksUrl ? 'arrow' : 'search', 'ic'), el('span', 't', looksUrl ? goUrl : T('resSearchGoogle', raw)));
    bindResult(box, r, (opts) => { noteOpen(goUrl); openUrl(goUrl, { background: !!opts?.background }); clearSearch(); });
    histToggleRow(box, histOn);
  }
  highlight();
}
function clearSearch() {
  closeHistGuide();
  chips = { scope: null, time: null };
  chipText = { scope: '', time: '' };
  suppressed = new Set();
  const q = $('#q'); q.value = '';
  renderChips(); search(''); q.blur();
}

/* ---------- History search: a switch with a short guide ----------
   Chrome only grants the optional "history" permission after its own prompt, so the switch opens
   a guide first: what it does, Allow (or Turn off), and a link to Side3's settings in Chrome. */
const EXT_SETTINGS_URL = () => 'chrome://extensions/?id=' + chrome.runtime.id;
function closeHistGuide() { $('#histGuide')?.remove(); }
async function toggleHistGuide(anchor) {
  if ($('#histGuide')) { closeHistGuide(); return; }
  const on = await historyAllowed();
  const g = el('div', 'guide'); g.id = 'histGuide'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', T('histTitle'));
  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico'); icon.append(ico('history'));
  const tt = el('div', 'ed-title'); tt.append(el('b', null, T('histTitle')), el('span', null, T(on ? 'histSubOn' : 'histSubOff')));
  const x = iconBtn('close', T('close')); x.type = 'button'; x.addEventListener('click', closeHistGuide);
  head.append(icon, tt, x);
  g.append(head);
  if (on) { const okr = el('div', 'g-ok'); okr.append(ico('check'), el('span', null, T('histIsOn'))); g.append(okr); }
  const steps = el('ol', 'g-steps');
  for (const k of on ? ['histOn1', 'histOn2'] : ['histStep1', 'histStep2', 'histStep3']) steps.append(el('li', null, T(k)));
  const go = el('button', on ? 'btn danger' : 'btn primary'); go.type = 'button';
  go.append(ico(on ? 'close' : 'check'), document.createTextNode(T(on ? 'histTurnOff' : 'histAllow')));
  go.addEventListener('click', async () => {
    let now = on;
    try {
      if (on) { await chrome.permissions.remove({ permissions: ['history'] }); now = false; }
      else now = await chrome.permissions.request({ permissions: ['history'] }); // Chrome shows its own prompt
    } catch (err) { console.warn(err); }
    histOK = now; clearHistCache(); closeHistGuide();
    if (now !== on) toast(T(now ? 'histToastOn' : 'histToastOff'));
    search($('#q').value); $('#q').focus();
  });
  const link = el('button', 'btn secondary'); link.type = 'button';
  link.append(ico('arrow'), document.createTextNode(T('histSettings')));
  link.addEventListener('click', () => { closeHistGuide(); openUrl(EXT_SETTINGS_URL()); });
  const btns = el('div', 'g-btns'); btns.append(go, link);
  g.append(steps, btns, el('div', 'ed-help', T('histHelp')));
  g.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeHistGuide(); $('#q').focus(); } });
  document.body.append(g);
  // above the switch when there's no room below
  const r = anchor.getBoundingClientRect(), h = g.getBoundingClientRect().height;
  g.style.right = '12px';
  g.style.top = (r.bottom + 6 + h <= innerHeight - 8 ? r.bottom + 6 : r.top - 6 - h >= 8 ? r.top - 6 - h : Math.max(8, innerHeight - 8 - h)) + 'px';
  go.focus();
}

/* ---------- Side panel position guide ----------
   Chrome has no API to move the side panel, so the header button shows how to do it in Settings. */
const APPEARANCE_URL = 'chrome://settings/appearance';
async function panelSide() {
  try { return (await chrome.sidePanel.getLayout()).side; } catch { return null; } // getLayout: Chrome 140+
}
function closeGuide() { $('#guide')?.remove(); $('#sideBtn').setAttribute('aria-expanded', 'false'); }
function toggleGuide() {
  if ($('#guide')) { closeGuide(); return; }
  closeMenu();
  const g = el('div', 'guide'); g.id = 'guide'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', T('sideGuideTitle'));
  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico'); icon.append(ico('panelLeft'));
  const tt = el('div', 'ed-title'); tt.append(el('b', null, T('sideGuideTitle')), el('span', null, T('sideGuideSub')));
  const x = iconBtn('close', T('close')); x.type = 'button'; x.addEventListener('click', closeGuide);
  head.append(icon, tt, x);
  const steps = el('ol', 'g-steps');
  for (const k of ['sideGuideStep1', 'sideGuideStep2']) steps.append(el('li', null, T(k)));
  const go = el('button', 'btn primary'); go.type = 'button';
  go.append(ico('arrow'), document.createTextNode(T('sideGuideOpen')));
  go.addEventListener('click', () => { closeGuide(); openUrl(APPEARANCE_URL); });
  g.append(head, steps, go, el('div', 'ed-help', T('sideGuideBack')));
  g.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeGuide(); $('#sideBtn').focus(); } });

  const b = $('#sideBtn'), r = b.getBoundingClientRect();
  g.style.top = r.bottom + 6 + 'px'; g.style.right = Math.max(12, innerWidth - r.right) + 'px';
  b.setAttribute('aria-expanded', 'true');
  document.body.append(g); go.focus();
  panelSide().then((side) => {
    if (side !== 'left' || !g.isConnected) return;
    const ok = el('div', 'g-ok'); ok.append(ico('check'), el('span', null, T('sideGuideDone'))); head.after(ok);
  });
}

/* ---------- 1.8: sort, copy Markdown, tidy a Collection ---------- */
const ARCHIVE = '99 Archive';
async function writeClipboard(text) {
  if (!text) { toast(T('toastNothingToCopy')); return; }
  try { await navigator.clipboard.writeText(text); toast(T('toastCopied')); }
  catch (err) { console.warn(err); toast(T('toastNothingToCopy')); }
}
async function copyMarkdown(id) {
  const [tree] = await chrome.bookmarks.getSubTree(id);
  const sel = selected.size && treeHas(tree, selected) ? selected : null;
  await writeClipboard(markdownTree(tree, 2, sel));
}
async function copyMarkdownIds(ids) {
  const parts = [];
  for (const id of ids) {
    try {
      const [n] = await chrome.bookmarks.getSubTree(id);
      parts.push(n.url ? '- [' + (n.title || n.url) + '](' + n.url + ')' : markdownTree(n, 2));
    } catch {}
  }
  await writeClipboard(parts.filter(Boolean).join('\n'));
}
function treeHas(n, ids) {
  if (ids.has(n.id)) return true;
  return (n.children || []).some((c) => treeHas(c, ids));
}
function openSort(n) {
  closeEditor(); closeMenu();
  const wrap = el('div', 'editor-wrap'); wrap.id = 'editor';
  const card = el('div', 'editor'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', T('sortTitle'));
  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico'); icon.append(ico('sort'));
  const tt = el('div', 'ed-title'); tt.append(el('b', null, T('sortTitle')), el('span', null, n.title || ''));
  const x = iconBtn('close', T('close')); x.type = 'button'; x.addEventListener('click', closeEditor);
  head.append(icon, tt, x);
  const list = el('div', 'pk-list');
  for (const opt of [
    ['sortName', (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })],
    ['sortNameDesc', (a, b) => b.title.localeCompare(a.title, undefined, { sensitivity: 'base' })],
    ['sortNewest', (a, b) => (b.dateAdded || 0) - (a.dateAdded || 0)],
    ['sortOldest', (a, b) => (a.dateAdded || 0) - (b.dateAdded || 0)],
  ]) {
    const r = el('button', 'row pk-row'); r.type = 'button';
    r.append(ico('sort', 'ic'), el('span', 't', T(opt[0])));
    r.addEventListener('click', () => { closeEditor(); runSort(n.id, opt[1]); });
    list.append(r);
  }
  card.append(head, el('span', 'ed-help', T('sortSub')), list);
  wrap.append(card); document.body.append(wrap);
  list.querySelector('button')?.focus();
}
async function runSort(id, cmp) {
  const [tree] = await chrome.bookmarks.getSubTree(id);
  const snaps = [];
  const collect = (node) => {
    if (node.url) return;
    const kids = node.children || [];
    if (kids.length > 1) snaps.push({ parentId: node.id, ids: kids.map((c) => c.id), sorted: [...kids].sort(cmp).map((c) => c.id) });
    kids.forEach(collect);
  };
  collect(tree);
  const changed = snaps.some((s) => s.sorted.some((cid, i) => cid !== s.ids[i]));
  if (!changed) { toast(T('toastAlreadySorted')); return; }
  await batch(async () => {
    for (const s of snaps) for (let i = 0; i < s.sorted.length; i++) await chrome.bookmarks.move(s.sorted[i], { parentId: s.parentId, index: i });
  });
  toast(T('toastSorted'), { label: T('undo'), fn: () => batch(async () => {
    for (const s of snaps) for (let i = 0; i < s.ids.length; i++) await chrome.bookmarks.move(s.ids[i], { parentId: s.parentId, index: i });
    toast(T('toastRestored'));
  }) });
}
async function findArchive() {
  const kids = await chrome.bookmarks.getChildren(BAR_ID);
  const hit = kids.find((k) => !k.url && k.title === ARCHIVE);
  if (hit) return { id: hit.id, created: false };
  const made = await chrome.bookmarks.create({ parentId: BAR_ID, title: ARCHIVE });
  return { id: made.id, created: true };
}
function collectLinks(n, out = []) {
  if (n.url) out.push(n); else (n.children || []).forEach((c) => collectLinks(c, out));
  return out;
}
function underArchive(n, flag = false) {
  const here = flag || n.title === ARCHIVE;
  const ids = new Set();
  const walk = (node, on) => {
    const next = on || node.title === ARCHIVE;
    if (next && node.url) ids.add(node.id);
    (node.children || []).forEach((c) => walk(c, next));
  };
  walk(n, n.title === ARCHIVE);
  return ids;
}
async function tidyPlan(id) {
  const [tree] = await chrome.bookmarks.getSubTree(id);
  const links = collectLinks(tree);
  const dupes = duplicateGroups(links, norm);
  const drop = new Set(dupes.flatMap((g) => g.items.filter((it) => it.id !== g.keepId).map((it) => it.id)));
  const empty = emptyFolders(tree);
  const archived = underArchive(tree);
  let stale = [], histOn = await historyAllowed();
  if (histOn && tree.title !== ARCHIVE) {
    const cut = new Date(); cut.setMonth(cut.getMonth() - 3);
    let hs = [];
    try { hs = await chrome.history.search({ text: '', startTime: cut.getTime(), maxResults: 5000 }); } catch { hs = []; }
    const recent = new Set(hs.map((h) => norm(h.url)));
    stale = links.filter((n) => !drop.has(n.id) && !archived.has(n.id) && (n.dateAdded || 0) < cut.getTime() && !recent.has(norm(n.url)));
  }
  return { tree, dupes, empty, stale, histOn };
}
function openTidy(n) {
  closeEditor(); closeMenu();
  const wrap = el('div', 'editor-wrap'); wrap.id = 'editor';
  const card = el('form', 'editor tidy'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', T('tidyTitle'));
  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico'); icon.append(ico('history'));
  const tt = el('div', 'ed-title'); tt.append(el('b', null, T('tidyTitle')), el('span', null, n.title || ''));
  const x = iconBtn('close', T('close')); x.type = 'button'; x.addEventListener('click', closeEditor);
  head.append(icon, tt, x);
  const body = el('div', 'tidy-body');
  const row = el('div', 'ed-btns');
  const cancel = el('button', 'btn secondary', T('cancel')); cancel.type = 'button';
  const ok = el('button', 'btn primary', T('tidyApply')); ok.type = 'submit';
  row.append(el('span', 'sp'), cancel, ok);
  card.append(head, body, row); wrap.append(card); document.body.append(wrap);
  cancel.addEventListener('click', closeEditor);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeEditor(); });
  let plan = null;
  const fill = async () => {
    plan = await tidyPlan(n.id);
    if (!wrap.isConnected) return;
    body.replaceChildren();
    if (!plan.dupes.length && !plan.empty.length && !plan.stale.length && plan.histOn) {
      closeEditor(); toast(T('tidyNone')); return;
    }
    if (plan.dupes.length) {
      body.append(el('h4', null, T('tidyDupes')));
      plan.dupes.forEach((g, gi) => {
        for (const it of g.items) {
          const lab = el('label', 'tidy-row');
          const radio = el('input'); radio.type = 'radio'; radio.name = 'dup' + gi; radio.value = it.id; radio.checked = it.id === g.keepId;
          radio.addEventListener('change', () => { g.keepId = it.id; });
          lab.append(radio, el('span', 't', it.title || host(it.url)), el('span', 'sub', host(it.url)));
          body.append(lab);
        }
      });
    }
    if (plan.empty.length) {
      body.append(el('h4', null, T('tidyEmpty')));
      for (const f of plan.empty) {
        const lab = el('label', 'tidy-row');
        const box = el('input'); box.type = 'checkbox'; box.checked = true; box.dataset.empty = f.id;
        lab.append(box, el('span', 't', f.title || T('folderNamePh')));
        body.append(lab);
      }
    }
    body.append(el('h4', null, T('tidyStale')));
    body.append(el('p', 'ed-help', T('tidyStaleHint')));
    if (!plan.histOn) {
      const b = el('button', 'btn secondary', T('tidyAllow')); b.type = 'button';
      b.addEventListener('click', async () => {
        const okp = await chrome.permissions.request({ permissions: ['history'] });
        histOK = okp; if (okp) fill();
      });
      body.append(el('p', 'ed-help', T('tidyNeedHist')), b);
    } else for (const it of plan.stale) {
      const lab = el('label', 'tidy-row');
      const box = el('input'); box.type = 'checkbox'; box.checked = true; box.dataset.stale = it.id;
      lab.append(box, el('span', 't', it.title || host(it.url)), el('span', 'sub', host(it.url)));
      body.append(lab);
    }
  };
  card.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!plan) return;
    const keep = new Map(plan.dupes.map((g) => [g, g.keepId]));
    const emptyIds = new Set([...body.querySelectorAll('[data-empty]:checked')].map((i) => i.dataset.empty));
    const staleIds = new Set([...body.querySelectorAll('[data-stale]:checked')].map((i) => i.dataset.stale));
    closeEditor();
    await applyTidy(plan, emptyIds, staleIds, keep);
  });
  fill();
}
async function applyTidy(plan, emptyIds, staleIds, keep) {
  const removed = [], moved = [];
  let archive = null;
  await batch(async () => {
    if (staleIds.size) {
      archive = await findArchive();
      for (const it of plan.stale) if (staleIds.has(it.id)) {
        moved.push({ id: it.id, parentId: it.parentId, index: it.index });
        await chrome.bookmarks.move(it.id, { parentId: archive.id });
      }
    }
    for (const g of plan.dupes) {
      const keepId = keep.get(g);
      for (const it of g.items) if (it.id !== keepId) {
        try { removed.push((await chrome.bookmarks.getSubTree(it.id))[0]); await chrome.bookmarks.remove(it.id); } catch {}
      }
    }
    for (const f of plan.empty) if (emptyIds.has(f.id)) {
      try { removed.push((await chrome.bookmarks.getSubTree(f.id))[0]); await chrome.bookmarks.removeTree(f.id); } catch {}
    }
  });
  if (!removed.length && !moved.length) { toast(T('tidyNone')); return; }
  toast(T('toastTidied'), { label: T('undo'), fn: () => batch(async () => {
    for (const s of [...removed].sort((a, b) => a.index - b.index)) await restoreTree(s, s.parentId, s.index);
    for (const m of [...moved].sort((a, b) => a.index - b.index)) { try { await chrome.bookmarks.move(m.id, { parentId: m.parentId, index: m.index }); } catch {} }
    if (archive?.created) { try { if (!(await chrome.bookmarks.getChildren(archive.id)).length) await chrome.bookmarks.remove(archive.id); } catch {} }
    toast(T('toastRestored'));
  }) });
}

/* ---------- 1.9: History, Recently closed, Read later ---------- */
function matchesQuery(parts) {
  const words = fold($('#q').value).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  return score(words, parts.map((p, i) => [fold(p || ''), 1, i])).total > 0;
}
async function permOn(name) {
  try { return await chrome.permissions.contains({ permissions: [name] }); } catch { return false; }
}
function setLibrary(on) {
  libOn = on;
  const btn = $('#libBtn');
  if (btn) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); }
  const box = $('#library'); if (box) box.hidden = !on;
  if (on) {
    $('#main').hidden = true; $('#results').hidden = true;
    closeGuide(); closeMenu(); closeHistGuide();
    $('#q').placeholder = T('libFilter'); $('#kbd').hidden = true;
    renderLibrary();
  } else {
    $('#q').placeholder = T('searchPlaceholder');
    renderChips();
    search($('#q').value);
  }
}
function permAsk(parent, body, name) {
  parent.append(el('p', 'hist-needed', body));
  const b = el('button', 'btn primary', T('libAllow')); b.type = 'button';
  b.addEventListener('click', async () => {
    const ok = await chrome.permissions.request({ permissions: [name] });
    if (name === 'history') histOK = ok;
    if (ok) renderLibrary();
  });
  parent.append(b);
}
function libLink(url, title, sub, acts, extra) {
  const r = el('div', 'row two' + (extra || ''));
  const tt = el('span', 't', title || host(url));
  if (sub) tt.append(el('div', 'path', sub));
  r.append(img(favicon(url), url), tt);
  if (acts?.length) {
    const box = el('span', 'acts');
    for (const a of acts) {
      const b = iconBtn(a.icon, a.label);
      b.addEventListener('click', (e) => { e.stopPropagation(); a.fn(); });
      box.append(b);
    }
    r.append(box);
  }
  return r;
}
async function renderLibrary() {
  const box = $('#library'); if (!box || !libOn) return;
  const seq = ++libSeq;
  box.replaceChildren();
  const tabs = el('div', 'lib-tabs');
  for (const [id, key] of [['hist', 'libHist'], ['closed', 'libClosed'], ['read', 'libRead']]) {
    const b = el('button', 'chip' + (libTab === id ? ' on' : ''), T(key)); b.type = 'button';
    b.addEventListener('click', () => { libTab = id; renderLibrary(); });
    tabs.append(b);
  }
  box.append(tabs);
  const body = el('div', 'lib-body'); box.append(body);
  if (libTab === 'hist') await renderHistLib(body, seq);
  else if (libTab === 'closed') await renderClosedLib(body, seq);
  else await renderReadLib(body, seq);
}
async function renderHistLib(body, seq) {
  if (!(await historyAllowed())) { if (seq === libSeq) permAsk(body, T('libHistHelp'), 'history'); return; }
  let hs = [];
  try { hs = await chrome.history.search({ text: '', startTime: Date.now() - 90 * 864e5, maxResults: 2000 }); } catch { hs = []; }
  if (seq !== libSeq) return;
  hs = hs.filter((h) => matchesQuery([h.title, h.url, host(h.url)]));
  if (!hs.length) { body.append(el('p', 'hist-needed', T('libEmpty'))); return; }
  const days = new Map();
  for (const h of hs) {
    const d = new Date(h.lastVisitTime || 0);
    const key = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(h);
  }
  const lang = document.documentElement.lang === 'vi' ? 'vi' : 'en';
  for (const list of days.values()) {
    body.append(el('h4', null, whenLabel(list[0].lastVisitTime, lang)));
    const byHost = new Map();
    for (const h of list) { const k = host(h.url); if (!byHost.has(k)) byHost.set(k, []); byHost.get(k).push(h); }
    const seen = new Set();
    for (const h of list) {
      const hostname = host(h.url);
      const pages = byHost.get(hostname);
      if (pages.length < 2) { body.append(histLibRow(h)); continue; }
      if (seen.has(hostname)) continue;
      seen.add(hostname);
      const head = el('div', 'lib-host');
      head.append(el('span', 't', hostname), el('span', 'sub', String(pages.length)));
      const forget = el('button', 'link-btn', T('forgetSite')); forget.type = 'button';
      forget.addEventListener('click', () => forgetHost(hostname));
      head.append(forget); body.append(head);
      for (const page of pages) body.append(histLibRow(page));
    }
  }
}
function histLibRow(h) {
  const r = libLink(h.url, h.title || host(h.url), histLine(h), [
    { icon: 'save', label: T('menuSaveTo'), fn: () => pickFolder({ heading: T('menuSaveTo'), sub: h.title || host(h.url), onPick: (target) => saveHistoryTo(h, target) }) },
    { icon: 'trash', label: T('delete'), fn: () => deleteHistoryUrl(h.url) },
  ]);
  r.addEventListener('click', () => { noteOpen(h.url); openUrl(h.url); });
  return r;
}
async function deleteHistoryUrl(url) {
  try { await chrome.history.deleteUrl({ url }); } catch (err) { console.warn(err); return; }
  toast(T('histNoUndo')); renderLibrary();
}
function forgetHost(hostname) {
  askConfirm(T('forgetSite'), T('forgetAsk', hostname), T('forgetDo'), async () => {
    let hs = [];
    try { hs = await chrome.history.search({ text: hostname, startTime: 0, maxResults: 10000 }); } catch { hs = []; }
    for (const h of hs) if (host(h.url) === hostname) { try { await chrome.history.deleteUrl({ url: h.url }); } catch {} }
    toast(T('histNoUndo')); renderLibrary();
  });
}
function askConfirm(title, body, okLabel, fn) {
  closeEditor();
  const wrap = el('div', 'editor-wrap'); wrap.id = 'editor';
  const card = el('div', 'editor'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', title);
  const head = el('div', 'ed-head');
  const tt = el('div', 'ed-title'); tt.append(el('b', null, title));
  const x = iconBtn('close', T('close')); x.type = 'button'; x.addEventListener('click', closeEditor);
  head.append(tt, x);
  const row = el('div', 'ed-btns');
  const cancel = el('button', 'btn secondary', T('cancel')); cancel.type = 'button';
  const yes = el('button', 'btn danger', okLabel); yes.type = 'button';
  cancel.addEventListener('click', closeEditor);
  yes.addEventListener('click', async () => { closeEditor(); await fn(); });
  row.append(el('span', 'sp'), cancel, yes);
  card.append(head, el('p', 'ed-help', body), row);
  wrap.append(card); document.body.append(wrap); yes.focus();
}
async function saveHistoryTo(h, target) {
  let parentId = target.id;
  if (target.kind === 'new') {
    const f = await chrome.bookmarks.create({ parentId: BAR_ID, title: target.title || T('newCollectionName') });
    parentId = f.id; state.space = f.id; save();
  }
  if (target.kind === 'fav') parentId = BAR_ID;
  await chrome.bookmarks.create({ parentId, title: h.title || host(h.url), url: h.url });
  toast(T('toastSaved')); revealFolder(parentId);
}
async function renderClosedLib(body, seq) {
  if (!(await permOn('sessions'))) { if (seq === libSeq) permAsk(body, T('libSessionsHelp'), 'sessions'); return; }
  let recent = [], devices = [];
  try { recent = await chrome.sessions.getRecentlyClosed({ maxResults: 25 }); } catch { recent = []; }
  try { devices = await chrome.sessions.getDevices(); } catch { devices = []; }
  if (seq !== libSeq) return;
  const drawSession = (s) => {
    if (s.tab) { const row = drawClosedTab(s.tab); if (row) body.append(row); return; }
    if (s.window) {
      const tabs = (s.window.tabs || []).filter((t) => matchesQuery([t.title, t.url]));
      if (!tabs.length && !matchesQuery([T('libWindow', (s.window.tabs || []).length)])) return;
      const head = el('div', 'lib-host');
      head.append(el('span', 't', T('libWindow', (s.window.tabs || []).length)));
      head.addEventListener('click', () => { if (s.window.sessionId) chrome.sessions.restore(s.window.sessionId); });
      body.append(head);
      for (const t of tabs) { const row = drawClosedTab(t); if (row) body.append(row); }
    }
  };
  let any = false;
  for (const s of recent) {
    const before = body.childNodes.length;
    drawSession(s);
    if (body.childNodes.length !== before) any = true;
  }
  for (const d of devices) {
    const sessions = d.sessions || [];
    if (!sessions.length) continue;
    const before = body.childNodes.length;
    body.append(el('h4', null, d.deviceName || T('libOther')));
    sessions.forEach(drawSession);
    if (body.childNodes.length === before + 1) body.lastChild.remove();
    else any = true;
  }
  if (!any) body.append(el('p', 'hist-needed', T('libEmpty')));
}
function drawClosedTab(t) {
  if (!matchesQuery([t.title, t.url])) return null;
  const r = libLink(t.url || '', t.title || host(t.url), host(t.url || ''));
  r.addEventListener('click', () => { if (t.sessionId) chrome.sessions.restore(t.sessionId); else if (t.url) openUrl(t.url); });
  return r;
}
async function renderReadLib(body, seq) {
  if (!(await permOn('readingList'))) { if (seq === libSeq) permAsk(body, T('libReadingHelp'), 'readingList'); return; }
  const add = el('button', 'link-btn', T('libAddTab')); add.type = 'button';
  add.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, windowId: winId });
    if (tab) await addReading(tab);
    renderLibrary();
  });
  body.append(add);
  let entries = [];
  try { entries = await chrome.readingList.query({}); } catch { entries = []; }
  if (seq !== libSeq) return;
  entries = entries.filter((e) => matchesQuery([e.title, e.url]));
  if (!entries.length) { body.append(el('p', 'hist-needed', T('libEmpty'))); return; }
  entries.sort((a, b) => (a.hasBeenRead - b.hasBeenRead) || ((b.creationTime || 0) - (a.creationTime || 0)));
  for (const e of entries) {
    const r = libLink(e.url, e.title || host(e.url), host(e.url), [
      { icon: e.hasBeenRead ? 'clock' : 'check', label: T(e.hasBeenRead ? 'libMarkUnread' : 'libMarkRead'), fn: async () => { await chrome.readingList.updateEntry({ url: e.url, hasBeenRead: !e.hasBeenRead }); renderLibrary(); } },
      { icon: 'trash', label: T('libRemove'), fn: async () => { await chrome.readingList.removeEntry({ url: e.url }); renderLibrary(); } },
    ], e.hasBeenRead ? ' read' : '');
    r.addEventListener('click', () => { noteOpen(e.url); openUrl(e.url); });
    body.append(r);
  }
}
async function addReading(tab) {
  const url = tab.url || tab.pendingUrl;
  if (!savable(url)) return;
  let ok = await permOn('readingList');
  if (!ok) { try { ok = await chrome.permissions.request({ permissions: ['readingList'] }); } catch { ok = false; } }
  if (!ok) return;
  try {
    await chrome.readingList.addEntry({ url, title: tab.title || host(url), hasBeenRead: false });
    toast(T('toastReadAdded'));
  } catch (err) { console.warn(err); toast(String(err.message || err)); }
}

/* ---------- Wiring ---------- */
let pend = null;
let quiet = 0; // > 0 while a batch of bookmark changes runs: render once at the end, not after every step
let pendFull = false; // a bookmark change is waiting: rebuild the tree too, not just the tabs
async function render() {
  const full = pendFull; pendFull = false;
  if (full) await loadBars(); // tab stars in this pass read both bars; renderBookmarks loads them again
  const m = $('#main'), top = m.scrollTop;
  const fid = document.activeElement?.closest?.('#space [data-id]')?.dataset.id; // keyboard focus survives the rebuild
  await renderTabs();
  if (full) await renderBookmarks(); else paintOpen();
  if (fid) document.querySelector(`#space [data-id="${fid}"]`)?.focus({ preventScroll: true });
  m.scrollTop = top; // keep the user where they were editing
  if (pendingReveal) {
    const id = pendingReveal; pendingReveal = null;
    document.querySelector(`#space [data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
  }
}
const schedule = () => { clearTimeout(pend); if (quiet) return; pend = setTimeout(render, 60); };
/* Bookmarks changed (or the Collection switched): rebuild everything. */
const refresh = () => { pendFull = true; bmIndex = null; folderIndex = null; schedule(); };
/* Tabs changed: a page loading or a title changing must not rebuild the bookmark tree,
   only the tab list, the open edge on Favorites, and the open dots on bookmarks. */
const refreshTabs = () => schedule();
function paintOpen() {
  document.querySelectorAll('#space .row[data-url]').forEach((r) => r.classList.toggle('open-dot', openUrls.has(norm(r.dataset.url))));
  document.querySelectorAll('#favs .fav-tile[data-url]').forEach((t) => {
    t.classList.toggle('open', favOpen(t.dataset.url));
    t.classList.toggle('view', favView(t.dataset.url));
  });
}
/* Run several bookmark changes as one: a single render afterwards. */
async function batch(fn) {
  quiet++;
  try { return await fn(); } finally { if (--quiet === 0) refresh(); }
}

function applyI18n() {
  document.documentElement.lang = chrome.i18n.getUILanguage().startsWith('vi') ? 'vi' : 'en';
  document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = T(n.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach((n) => { n.title = T(n.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-ph]').forEach((n) => { n.placeholder = T(n.dataset.i18nPh); });
  document.querySelectorAll('[data-i18n-aria]').forEach((n) => { n.setAttribute('aria-label', T(n.dataset.i18nAria)); });
}

/* Tell the background this window's panel is open (for the Alt+S show/hide toggle). */
function connectPanel() {
  const port = chrome.runtime.connect({ name: 'panel' });
  port.postMessage({ windowId: winId });
  port.onDisconnect.addListener(() => setTimeout(connectPanel, 1000)); // service worker restarted
}

async function init() {
  applyI18n();
  const stored = (await chrome.storage.local.get('sidebar')).sidebar;
  if (stored) state = { space: stored.space || null, open: stored.open || {}, lastSaveTo: stored.lastSaveTo || null };
  introSeen = !!(await chrome.storage.local.get('introSeen')).introSeen;
  twoBarsSeen = !!(await chrome.storage.local.get('twoBarsSeen')).twoBarsSeen;
  try { keywords = (await chrome.storage.sync.get('keywords')).keywords || {}; } catch { keywords = {}; }
  try { opens = (await chrome.storage.local.get('opens')).opens || {}; } catch { opens = {}; }
  try { tabIcons = (await chrome.storage.local.get('tabIcons')).tabIcons || {}; } catch { tabIcons = {}; }
  try { tabAct = (await chrome.storage.session.get('activity')).activity || {}; } catch { tabAct = {}; }
  try { const s = await chrome.storage.sync.get(['actOff', 'actAllOff']); actOff = s.actOff || {}; actAllOff = !!s.actAllOff; } catch {}
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'sync' && ch.keywords) keywords = ch.keywords.newValue || {};
    if (area === 'sync' && (ch.actOff || ch.actAllOff)) {
      if (ch.actOff) actOff = ch.actOff.newValue || {};
      if (ch.actAllOff) actAllOff = !!ch.actAllOff.newValue;
      paintActivity();
    }
    if (area === 'session' && ch.activity) { tabAct = ch.activity.newValue || {}; paintActivity(); }
  });
  winId = (await chrome.windows.getCurrent()).id;
  connectPanel();
  chrome.runtime.onMessage.addListener((m) => { if (m && m.type === 'close-panel' && m.windowId === winId) window.close(); });
  await loadBars();
  await renderTabs(); await renderBookmarks(); await renderTabs();

  for (const ev of ['onCreated', 'onRemoved', 'onUpdated', 'onActivated', 'onMoved', 'onAttached', 'onDetached']) chrome.tabs[ev].addListener(refreshTabs);
  // tabs in other windows teach icons too
  chrome.tabs.onUpdated.addListener((id, info, tab) => { if (info.favIconUrl && tab.windowId !== winId && noteIcon(tab)) repaintIcons(); });
  for (const ev of ['onCreated', 'onRemoved', 'onUpdated', 'onMoved']) chrome.tabGroups[ev].addListener(refreshTabs);
  for (const ev of ['onCreated', 'onRemoved', 'onChanged', 'onMoved', 'onChildrenReordered']) chrome.bookmarks[ev].addListener(refresh);
  for (const ev of ['onAdded', 'onRemoved']) chrome.permissions?.[ev]?.addListener(() => { histOK = null; clearHistCache(); if (libOn) renderLibrary(); else if ($('#q').value || chips.scope || chips.time) search($('#q').value); });

  // Drop on empty space: end of Favorites, or end of the current Collection.
  dropTarget($('#favs'), { accepts: (d) => d.kind === 'tab' || !d.folder, mode: () => 'into', onDrop: (d) => placeAt(d, BAR_ID, lastFavIndex() + 1, true) });
  dropTarget($('#space'), { accepts: (d) => !!state.space && d.id !== state.space, mode: () => 'into', onDrop: (d) => placeAt(d, state.space) });

  const tree = $('#space');
  tree.tabIndex = 0; tree.setAttribute('role', 'tree'); tree.setAttribute('aria-label', T('treeLabel')); tree.setAttribute('aria-multiselectable', 'true');
  tree.addEventListener('keydown', treeKeys);
  tree.addEventListener('focusin', (e) => { if (e.target.dataset?.id) lastFocus = e.target.dataset.id; });
  tree.addEventListener('focus', () => { // Tab into the tree: back to the last row, else the first
    (lastFocus && document.querySelector(`#space [data-id="${lastFocus}"]`)?.offsetParent ? document.querySelector(`#space [data-id="${lastFocus}"]`) : visibleItems()[0])?.focus();
  });
  $('#newTab').addEventListener('click', () => chrome.tabs.create({ windowId: winId }));
  $('#dupBtn').addEventListener('click', () => closeTabsWithUndo(dupExtra));
  $('#tabsMore').addEventListener('click', tabsMenu);
  $('#newCol').addEventListener('click', newCollection);
  // Right-click empty space: new folder in the current Collection, or a new Collection.
  $('#space').addEventListener('contextmenu', (e) => {
    if (!state.space) return;
    showMenu(e, [{ icon: 'folderAdd', label: T('newFolder'), fn: () => newFolder(state.space) }]);
  });
  $('#spaces').addEventListener('contextmenu', (e) => showMenu(e, [{ icon: 'folderAdd', label: T('newCollectionName'), fn: newCollection }]));
  $('#sideBtn').addEventListener('click', toggleGuide);
  $('#libBtn').addEventListener('click', () => setLibrary(!libOn));
  document.addEventListener('mousedown', (e) => {
    if (!e.target.closest('#ctxmenu')) closeMenu();
    if (!e.target.closest('#guide, #sideBtn')) closeGuide();
    if (!e.target.closest('#histGuide, .hist-toggle')) closeHistGuide();
    // a click anywhere but a Collection item (or the menu / Undo toast) ends the selection
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.target.closest('#space [data-id], #ctxmenu, .toast')) clearSelection();
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.target.closest('#tabs .row, #ctxmenu, .toast')) clearTabSel();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenu();
      if (libOn && !$('#editor')) { setLibrary(false); return; }
      if (!$('#editor')) { clearSelection(); clearTabSel(); }
    }
    const typing = e.target.closest?.('input, textarea, [contenteditable]') || $('#editor');
    if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && tabSel.size) { e.preventDefault(); closeTabsWithUndo(selTabs()); return; }
    const focusRow = e.target.closest?.('#space [data-id]');
    if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && (selected.size || focusRow)) {
      e.preventDefault(); deleteManyWithUndo(selected.size ? selectedTop() : [focusRow.dataset.id]);
    }
  });
  window.addEventListener('blur', () => { closeMenu(); closeGuide(); closeHistGuide(); });
  $('#main').addEventListener('scroll', closeMenu, { passive: true });
  isMac = /Mac/i.test(navigator.platform || navigator.userAgent);
  $('#kbd').textContent = isMac ? '⌘K' : 'Ctrl K';
  const q = $('#q');
  q.addEventListener('input', onQueryInput);
  q.addEventListener('keydown', async (e) => {
    if (libOn) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setLibrary(false); }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, Math.max(items.length - 1, 0)); highlight(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); highlight(); }
    else if (e.key === 'Tab' && menuMode) { e.preventDefault(); items[sel]?.act({}); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const background = e.metaKey || e.ctrlKey;
      if (!menuMode) {
        const parsed = takeChips(q.value, true);
        if (parsed.took) q.value = parsed.rest;
        renderChips();
        await search(q.value);
      }
      items[sel]?.act({ background });
    } else if (e.key === 'Backspace' && q.selectionStart === 0 && q.selectionEnd === 0 && (chips.time || chips.scope)) {
      e.preventDefault();
      const kind = chips.time ? 'time' : 'scope';
      suppressed.add(fold(chipText[kind]));
      q.value = joinBack(chipText[kind], q.value);
      chips[kind] = null; chipText[kind] = '';
      renderChips(); search(q.value);
    } else if (e.key === 'Escape') {
      if (q.value || chips.scope || chips.time) {
        chips = { scope: null, time: null }; chipText = { scope: '', time: '' }; suppressed = new Set();
        q.value = ''; renderChips(); closeHistGuide(); search('');
      } else q.blur();
    }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); q.focus(); q.select(); return; }
    if (e.key === '/' && document.activeElement !== q && !$('#editor')) { e.preventDefault(); q.focus(); }
  });
}
init();
