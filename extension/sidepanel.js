/* Side3 — Arc/Dia-style side panel: favorites, bookmark Collections, vertical tabs, quick search. */
const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const BAR_ID = '1';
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

const favicon = (url, size = 32) => {
  const u = new URL(chrome.runtime.getURL('/_favicon/'));
  u.searchParams.set('pageUrl', url); u.searchParams.set('size', String(size));
  return u.toString();
};
const img = (src) => { const i = el('img', 'fav'); i.src = src; i.alt = ''; i.loading = 'lazy'; return i; };
const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const norm = (url) => (url || '').replace(/#.*$/, '').replace(/\/$/, '');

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
  e.preventDefault(); openUrl(url, { background: e.metaKey || e.ctrlKey || e.button === 1 });
};

/* ---------- Bookmarks: favorites + spaces ---------- */
/* Fetch everything first, build off-screen, then swap in one go: emptying the list while waiting
   for Chrome made the panel flash and jump back to the top. */
async function renderBookmarks() {
  barNodes = await chrome.bookmarks.getChildren(BAR_ID);
  const favs = barNodes.filter((n) => n.url);
  const spaces = barNodes.filter((n) => !n.url);
  const barTree = (await chrome.bookmarks.getSubTree(BAR_ID))[0];
  if (!spaces.find((s) => s.id === state.space)) {
    state.space = (spaces.find((s) => /WIP/i.test(s.title)) || spaces[0] || {}).id || null;
  }
  let sub = null;
  if (state.space) { try { [sub] = await chrome.bookmarks.getSubTree(state.space); } catch {} }

  const fv = document.createDocumentFragment();
  for (const b of favs) {
    const t = el('button', 'fav-tile' + (favOpen(b.url) ? ' open' : '')); t.dataset.url = b.url;
    t.title = T('favTileTip', b.title || host(b.url)); t.setAttribute('aria-label', b.title || host(b.url));
    const i = el('img'); i.src = favicon(b.url, 64); i.alt = ''; t.append(i, el('span', 'dot'));
    t.addEventListener('click', clickOpen(b.url)); t.addEventListener('auxclick', clickOpen(b.url));
    onEdit(t, b);
    dragSource(t, () => ({ kind: 'bm', id: b.id, folder: false, parentId: BAR_ID }));
    dropTarget(t, { axis: 'x', accepts: (d) => d.kind === 'tab' || !d.folder, mode: () => 'order',
      onDrop: (d, z) => placeAt(d, BAR_ID, posOf(b, z), true) });
    fv.append(t);
  }

  const counts = Object.fromEntries((barTree.children || []).filter((n) => !n.url).map((n) => [n.id, countLinks(n)]));
  const nav = document.createDocumentFragment();
  for (const s of spaces) {
    const c = el('button', 'chip' + (s.id === state.space ? ' on' : ''), s.title);
    c.append(el('span', 'n', String(counts[s.id] ?? '')));
    c.addEventListener('click', () => { state.space = s.id; save(); refresh(); });
    c.addEventListener('dblclick', (e) => { e.preventDefault(); openEditor(s); });
    onEdit(c, s); c.title = T('collectionTip', s.title);
    dragSource(c, () => ({ kind: 'bm', id: s.id, folder: true, parentId: BAR_ID }));
    const isBarFolder = (d) => d.kind === 'bm' && d.folder && d.parentId === BAR_ID;
    dropTarget(c, { axis: 'x', accepts: (d) => d.id !== s.id, mode: (d) => (isBarFolder(d) ? 'order' : 'into'),
      onDrop: (d, z) => (z === 'into' ? placeAt(d, s.id) : placeAt(d, BAR_ID, posOf(s, z))) });
    nav.append(c);
  }
  const box = document.createDocumentFragment();
  if (sub && !sub.children?.length) box.append(el('div', 'empty', T('emptyCollection')));
  for (const n of sub?.children || []) box.append(bmNode(n, 1));

  // swap in synchronously: no empty frame, so nothing flashes and the scroll position holds
  $('#favs').replaceChildren(fv); $('#favCount').textContent = favs.length || '';
  $('#spaces').replaceChildren(nav); $('#space').replaceChildren(box);
  paintSelection();
  renderIntro(spaces.length);
}

/* ---------- First run ----------
   No folders on the Bookmarks Bar yet: a welcome card that makes the first Collection.
   Folders already there: a one-time card on how Side3 maps to bookmarks. */
let introSeen = false;
function renderIntro(nSpaces) {
  const box = $('#intro');
  if (nSpaces && introSeen) { box.hidden = true; box.replaceChildren(); return; }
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
  box.replaceChildren(card); box.hidden = false;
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
      if (isFolder) box._setOpen(!box.classList.contains('open')); else openUrl(row.dataset.url, { background: mod });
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
    r.append(img(favicon(n.url)), el('span', 't', n.title || host(n.url)), el('span', 'sub', host(n.url)), editActs(n));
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
      if (!snap.url && snap.parentId === BAR_ID) { state.space = made.id; save(); }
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
  if (parentId !== state.space && parentId !== BAR_ID) state.open[parentId] = true;
  await save(); refresh(); openEditor(f);
}
async function newCollection() {
  const f = await chrome.bookmarks.create({ parentId: BAR_ID, title: T('newCollectionName') });
  state.space = f.id; await save(); refresh(); openEditor(f);
}
function menuFor(n) {
  const isLink = !!n.url, isFav = isLink && n.parentId === BAR_ID, isCol = !isLink && n.parentId === BAR_ID;
  const items = [];
  if (isLink) {
    items.push({ icon: 'arrow', label: T('menuOpen'), fn: () => openUrl(n.url) });
    items.push({ icon: 'arrow', label: T('menuOpenBg'), fn: () => openUrl(n.url, { background: true }) });
    items.push({ icon: 'edit', label: T(isFav ? 'editFavorite' : 'editLink'), fn: () => openEditor(n) });
    if (!isFav) items.push({ icon: 'folderAdd', label: T('newFolder'), fn: () => newFolder(n.parentId, n.index + 1) });
  } else {
    items.push({ icon: 'folderAdd', label: T(isCol ? 'newFolderInCol' : 'newFolderInside'), fn: () => (isCol ? (state.space = n.id, newFolder(n.id)) : newFolder(n.id)) });
    items.push({ icon: 'edit', label: T(isCol ? 'renameCollection' : 'renameFolder'), fn: () => openEditor(n) });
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
  if (urls.length) items.push({ icon: 'arrow', label: T('menuOpenNBg', urls.length), fn: async () => { for (const u of urls) await openUrl(u, { background: true }); } }, '-');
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
  const isFav = isLink && n.parentId === BAR_ID;
  const isCol = !isLink && n.parentId === BAR_ID;
  const wrap = el('div', 'editor-wrap'); wrap.id = 'editor';
  const card = el('form', 'editor'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');

  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico');
  if (isLink) icon.append(img(favicon(n.url, 64))); else icon.append(ico('folder'));
  const tt = el('div', 'ed-title');
  const heading = T(isFav ? 'editFavorite' : isLink ? 'editBookmark' : isCol ? 'renameCollection' : 'renameFolder');
  const sub = isFav ? T('favSub') : isLink ? host(n.url) : isCol ? T('colSub') : T('folderSub');
  tt.append(el('b', null, heading), el('span', null, sub));
  const x = iconBtn('close', T('close')); x.type = 'button'; x.addEventListener('click', closeEditor);
  head.append(icon, tt, x); card.append(head);

  const fTitle = el('label', 'field', T('fieldName')); const title = el('input');
  title.value = n.title || ''; title.placeholder = isLink ? host(n.url) : T('folderNamePh'); title.spellcheck = false;
  fTitle.append(title); card.append(fTitle);
  let url = null; const err = el('div', 'ed-err');
  if (isLink) {
    const fUrl = el('label', 'field', T('fieldLink')); url = el('input');
    url.value = n.url; url.placeholder = 'https://…'; url.spellcheck = false;
    fUrl.append(url); card.append(fUrl, el('span', 'ed-help', T(isFav ? 'helpFav' : 'helpLink')));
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
  const foot = el('div', 'ed-foot'); foot.append(el('span', null, T('footEnter')), el('span', null, T('footEsc')), el('span', null, T('footRight')));
  card.append(foot);

  cancel.addEventListener('click', closeEditor);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeEditor(); });
  card.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeEditor(); } });
  card.addEventListener('submit', async (e) => {
    e.preventDefault();
    const changes = { title: title.value.trim() };
    if (!isLink && !changes.title) { err.textContent = T('errFolderName'); title.focus(); return; }
    if (isLink) {
      const u = fixUrl(url.value);
      if (!u) { err.textContent = T('errLink'); url.focus(); return; }
      changes.url = u;
    }
    try { await chrome.bookmarks.update(n.id, changes); toast(T(isLink ? 'toastSaved' : 'toastRenamed')); closeEditor(); }
    catch (ex) { err.textContent = String(ex.message || ex); }
  });
  [title, url].forEach((i) => i && i.addEventListener('input', () => { err.textContent = ''; }));
  wrap.append(card); document.body.append(wrap);
  title.focus(); title.select();
}
function closeEditor() { $('#editor')?.remove(); }

const lastFavIndex = () => barNodes.reduce((m, k, i) => (k.url ? i : m), -1);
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
      p.append(img(t.favIconUrl || favicon(t.url)));
      p.addEventListener('click', () => chrome.tabs.update(t.id, { active: true }));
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
function pickFolder({ heading, sub, favorites, onPick }) {
  closeEditor(); closeMenu();
  const wrap = el('div', 'editor-wrap'); wrap.id = 'editor';
  const card = el('div', 'editor picker'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', heading);
  const head = el('div', 'ed-head');
  const icon = el('span', 'ed-ico'); icon.append(ico('save'));
  const tt = el('div', 'ed-title'); tt.append(el('b', null, heading), el('span', null, sub));
  const x = iconBtn('close', T('close')); x.type = 'button'; x.addEventListener('click', closeEditor);
  head.append(icon, tt, x);
  const filter = el('input', 'pk-filter'); filter.placeholder = T('pickFilter'); filter.spellcheck = false; filter.setAttribute('aria-label', T('pickFilter'));
  const list = el('div', 'pk-list'); list.setAttribute('role', 'listbox');
  const foot = el('div', 'ed-foot'); foot.append(el('span', null, T('pickKeys')), el('span', null, T('footEsc')));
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
    if (name && !all.some((o) => o.kind === 'folder' && fold(o.title) === fold(name))) opts.push({ kind: 'new', title: name, label: T('pickNewNamed', name) });
    for (const o of opts) {
      const r = el('div', 'row pk-row' + (o.depth ? ' sub' : '')); r.setAttribute('role', 'option');
      r.style.paddingLeft = 8 + (words.length ? 0 : o.depth || 0) * 16 + 'px';
      r.append(ico(o.kind === 'fav' ? 'star' : o.kind === 'new' ? 'folderAdd' : 'folder', 'ic'), el('span', 't', o.label || o.title));
      if (words.length && o.depth) r.append(el('span', 'sub', o.path.split(' › ').slice(0, -1).join(' › ')));
      r.addEventListener('click', () => done(o));
      r.addEventListener('mousemove', () => { if (rows[cur] !== r) go(rows.indexOf(r)); });
      list.append(r); rows.push(r);
    }
    if (!rows.length) list.append(el('div', 'empty', T('pickNone')));
    const pre = words.length ? 0 : Math.max(0, opts.findIndex((o) => o.id && o.id === (state.lastSaveTo || state.space)));
    go(pre);
  }
  chrome.bookmarks.getSubTree(BAR_ID).then(([bar]) => {
    if (favorites) all.push({ kind: 'fav', id: BAR_ID, title: T('favorites'), path: T('favorites'), depth: 0 });
    const walk = (n, depth, path) => {
      for (const c of n.children || []) {
        if (c.url) continue;
        const p = [...path, c.title];
        all.push({ kind: 'folder', id: c.id, title: c.title, path: p.join(' › '), depth });
        walk(c, depth + 1, p);
      }
    };
    walk(bar, 0, []);
    all.push({ kind: 'new', label: T('pickNew') });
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
async function revealFolder(id) {
  try {
    let [n] = await chrome.bookmarks.get(id);
    if (n.parentId === BAR_ID) { state.space = n.id; save(); refresh(); return; }
    while (n.parentId && n.parentId !== BAR_ID) { state.open[n.id] = true; [n] = await chrome.bookmarks.get(n.parentId); }
    state.space = n.id; save(); refresh();
  } catch {}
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
  if (!t.active && !t.discarded) items.push({ icon: 'moon', label: T('menuSleep'), fn: () => sleepTabs([t]) });
  items.push({ icon: 'moon', label: T('menuSleepOthers'), fn: sleepOthers });
  if (dupExtra.length) items.push({ icon: 'copy', label: T('closeDupsN', dupExtra.length), fn: () => closeTabsWithUndo(dupExtra) });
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
  showMenu(e, items);
}

/* Pin = bookmark in the current Space (or a Favorite on the Bookmarks Bar).
   A Favorite whose link is a site's home page (e.g. soundcloud.com/) counts for every page of that site. */
let pinMap = new Map();   // norm(url) -> [bookmark ids] inside the current Space
let favList = [];         // Favorites: bookmarks directly on the Bookmarks Bar
async function pinTarget() {
  if (state.space) { try { const [f] = await chrome.bookmarks.get(state.space); return { id: f.id, name: f.title }; } catch {} }
  return { id: BAR_ID, name: 'Favorites' };
}
async function spacePins() {
  favList = (await chrome.bookmarks.getChildren(BAR_ID)).filter((n) => n.url);
  const { id } = await pinTarget(); const map = new Map();
  if (id === BAR_ID) return map;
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
  const target = await pinTarget(); if (target.id === BAR_ID) return;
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
  r.append(img(t.favIconUrl || favicon(t.url)), el('span', 't', t.title || host(t.url)));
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
   Fuzzy: every word you type must match the title, site, folder path or link, in any order,
   ignoring accents (ke hoach finds Kế hoạch), allowing a typo in longer words, or letters in order (gdoc → Google Docs). */
const fold = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
/* Folded copy with the same length as the original (one char per char), so matches can be highlighted. */
const foldKeep = (s) => (s || '').split('').map((c) => fold(c)[0] || c).join(''); // per UTF-16 unit, so indexes line up
function within1(a, b) { // Damerau-Levenshtein distance ≤ 1
  if (a === b) return true;
  const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
/* How well one typed word matches one field: 0 = no match. Also returns the matched range for highlighting. */
function wordScore(w, f) {
  const at = f.indexOf(w);
  if (at >= 0) return { s: at === 0 || /[^a-z0-9]/.test(f[at - 1]) ? 10 : 7, at, len: w.length };
  if (w.length >= 4) { // one typo, against each word of the field (or its start)
    for (const m of f.matchAll(/[a-z0-9]+/g)) {
      const word = m[0];
      if (within1(w, word) || within1(w, word.slice(0, w.length)) || within1(w, word.slice(0, w.length + 1))) return { s: 4, at: m.index, len: Math.min(word.length, w.length) };
    }
  }
  if (w.length >= 3) { // letters in order, close together
    let i = 0, start = -1, pos = 0;
    for (; i < w.length; i++) { pos = f.indexOf(w[i], pos); if (pos < 0) return null; if (start < 0) start = pos; pos++; }
    if (pos - start <= w.length * 3) return { s: 2, at: -1 };
  }
  return null;
}
/* Score an item; fields: [[foldedText, weight], …]. Returns 0 unless every word matches somewhere. */
function score(words, fields) {
  let total = 0, hits = [];
  for (const w of words) {
    let best = null;
    for (const [f, wt, k] of fields) { const m = f && wordScore(w, f); if (m && (!best || m.s * wt > best.v)) best = { v: m.s * wt, k, ...m }; }
    if (!best) return { total: 0 };
    total += best.v; if (best.k === 0 && best.at >= 0) hits.push([best.at, best.len]);
  }
  return { total, hits };
}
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
let bmIndex = null; // every bookmark with its folder path, built on first search, dropped when bookmarks change
async function bookmarkIndex() {
  if (bmIndex) return bmIndex;
  const out = [];
  const walk = (n, path) => {
    if (n.url) { const p = path.join(' › '); out.push({ id: n.id, title: n.title, url: n.url, path: p, f: [foldKeep(n.title), fold(host(n.url)), fold(p), fold(n.url)] }); return; }
    for (const c of n.children || []) walk(c, c.url ? path : [...path, c.title]);
  };
  // Bookmarks Bar folders are Collections, so paths start there; other roots keep their own name
  for (const root of (await chrome.bookmarks.getTree())[0].children || []) walk(root, root.id === BAR_ID ? [] : [root.title]);
  return (bmIndex = out);
}
const fieldsOf = (f) => [[f[0], 3, 0], [f[1], 2, 1], [f[2], 1.5, 2], [f[3], 1, 3]];
let histOK = null; // has the user granted the optional "history" permission?
async function historyAllowed() {
  if (histOK == null) { try { histOK = await chrome.permissions.contains({ permissions: ['history'] }); } catch { histOK = false; } }
  return histOK;
}
let histCache = null; // the last 90 days of history, read at most every 30 s while typing
async function historyIndex() {
  if (histCache && Date.now() - histCache.at < 30000) return histCache.list;
  const hs = await chrome.history.search({ text: '', startTime: Date.now() - 90 * 864e5, maxResults: 3000 });
  const list = hs.map((h) => ({ h, f: [foldKeep(h.title), fold(host(h.url)), '', fold(h.url)] }));
  histCache = { at: Date.now(), list };
  return list;
}
let sel = 0, items = [], searchSeq = 0;
async function search(q) {
  const box = $('#results'); const seq = ++searchSeq;
  if (!q.trim()) { box.hidden = true; $('#main').hidden = false; return; }
  const words = fold(q).split(/\s+/).filter(Boolean);
  const rank = (list) => list.map((it) => ({ it, ...score(words, fieldsOf(it.f)) })).filter((r) => r.total > 0).sort((a, b) => b.total - a.total);

  const tabs = (await chrome.tabs.query({ windowId: winId })).map((t) => ({ t, f: [foldKeep(t.title), fold(host(t.url)), '', fold(t.url)] }));
  const tabHits = rank(tabs).slice(0, 8);
  const bmHits = rank(await bookmarkIndex()).slice(0, 25);
  let histHits = [];
  const histOn = await historyAllowed();
  if (histOn && q.trim().length > 1) {
    const seen = new Set([...tabHits.map((r) => norm(r.it.t.url)), ...bmHits.map((r) => norm(r.it.url))]);
    histHits = rank((await historyIndex()).filter((x) => !seen.has(norm(x.h.url)))).slice(0, 8);
  }
  if (seq !== searchSeq) return; // a newer search started while this one waited

  $('#main').hidden = true; box.hidden = false; box.replaceChildren(); items = []; sel = 0;
  const looksUrl = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q.trim());
  const goUrl = looksUrl ? (/^https?:/.test(q) ? q.trim() : 'https://' + q.trim()) : 'https://www.google.com/search?q=' + encodeURIComponent(q);
  const add = (row, act) => { items.push({ row, act }); row.addEventListener('click', act); box.append(row); };

  if (tabHits.length) {
    box.append(el('h4', null, T('openTabs')));
    for (const { it: { t }, hits } of tabHits) {
      const r = el('div', 'row'); r.append(img(t.favIconUrl || favicon(t.url)), marked(t.title || host(t.url), hits), el('span', 'sub', T('resSwitch')));
      add(r, () => { chrome.tabs.update(t.id, { active: true }); clearSearch(); });
    }
  }
  if (bmHits.length) {
    box.append(el('h4', null, T('resBookmarks')));
    for (const { it: b, hits } of bmHits) {
      const r = el('div', 'row two'); const tt = marked(b.title || host(b.url), b.title ? hits : []);
      tt.append(el('div', 'path', b.path || host(b.url)));
      r.append(img(favicon(b.url)), tt);
      add(r, () => { openUrl(b.url); clearSearch(); });
    }
  }
  if (histHits.length) {
    box.append(el('h4', null, T('resHistory')));
    for (const { it: { h }, hits } of histHits) {
      const r = el('div', 'row two'); const tt = marked(h.title || host(h.url), h.title ? hits : []);
      tt.append(el('div', 'path', host(h.url)));
      r.append(img(favicon(h.url)), tt);
      add(r, () => { openUrl(h.url); clearSearch(); });
    }
  }
  box.append(el('h4', null, T(looksUrl ? 'resOpenUrl' : 'resWeb')));
  const r = el('div', 'row'); r.append(ico(looksUrl ? 'arrow' : 'search', 'ic'), el('span', 't', looksUrl ? goUrl : T('resSearchGoogle', q)));
  add(r, () => { openUrl(goUrl); clearSearch(); });
  if (chrome.permissions) { // on/off switch for history search, always last
    const hr = el('div', 'row hist-toggle'); hr.setAttribute('role', 'switch'); hr.setAttribute('aria-checked', String(histOn));
    hr.append(ico('history', 'ic'), el('span', 't', T('histToggle')), el('span', 'switch' + (histOn ? ' on' : '')));
    add(hr, () => toggleHistGuide(hr));
  }
  highlight();
}
function highlight() { items.forEach((it, i) => it.row.classList.toggle('sel', i === sel)); items[sel]?.row.scrollIntoView({ block: 'nearest' }); }
function clearSearch() { closeHistGuide(); const q = $('#q'); q.value = ''; search(''); q.blur(); }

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
    histOK = now; histCache = null; closeHistGuide();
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

/* ---------- Wiring ---------- */
let pend = null;
let quiet = 0; // > 0 while a batch of bookmark changes runs: render once at the end, not after every step
let pendFull = false; // a bookmark change is waiting: rebuild the tree too, not just the tabs
async function render() {
  const full = pendFull; pendFull = false;
  const m = $('#main'), top = m.scrollTop;
  const fid = document.activeElement?.closest?.('#space [data-id]')?.dataset.id; // keyboard focus survives the rebuild
  await renderTabs();
  if (full) await renderBookmarks(); else paintOpen();
  if (fid) document.querySelector(`#space [data-id="${fid}"]`)?.focus({ preventScroll: true });
  m.scrollTop = top; // keep the user where they were editing
}
const schedule = () => { clearTimeout(pend); if (quiet) return; pend = setTimeout(render, 60); };
/* Bookmarks changed (or the Collection switched): rebuild everything. */
const refresh = () => { pendFull = true; bmIndex = null; schedule(); };
/* Tabs changed: a page loading or a title changing must not rebuild the bookmark tree,
   only the tab list and the "open" dots on bookmarks and Favorites. */
const refreshTabs = () => schedule();
function paintOpen() {
  document.querySelectorAll('#space .row[data-url]').forEach((r) => r.classList.toggle('open-dot', openUrls.has(norm(r.dataset.url))));
  document.querySelectorAll('#favs .fav-tile[data-url]').forEach((t) => t.classList.toggle('open', favOpen(t.dataset.url)));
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
  winId = (await chrome.windows.getCurrent()).id;
  connectPanel();
  chrome.runtime.onMessage.addListener((m) => { if (m && m.type === 'close-panel' && m.windowId === winId) window.close(); });
  await renderTabs(); await renderBookmarks(); await renderTabs();

  for (const ev of ['onCreated', 'onRemoved', 'onUpdated', 'onActivated', 'onMoved', 'onAttached', 'onDetached']) chrome.tabs[ev].addListener(refreshTabs);
  for (const ev of ['onCreated', 'onRemoved', 'onUpdated', 'onMoved']) chrome.tabGroups[ev].addListener(refreshTabs);
  for (const ev of ['onCreated', 'onRemoved', 'onChanged', 'onMoved', 'onChildrenReordered']) chrome.bookmarks[ev].addListener(refresh);
  for (const ev of ['onAdded', 'onRemoved']) chrome.permissions?.[ev]?.addListener(() => { histOK = null; histCache = null; if ($('#q').value) search($('#q').value); });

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
  document.addEventListener('mousedown', (e) => {
    if (!e.target.closest('#ctxmenu')) closeMenu();
    if (!e.target.closest('#guide, #sideBtn')) closeGuide();
    if (!e.target.closest('#histGuide, .hist-toggle')) closeHistGuide();
    // a click anywhere but a Collection item (or the menu / Undo toast) ends the selection
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.target.closest('#space [data-id], #ctxmenu, .toast')) clearSelection();
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.target.closest('#tabs .row, #ctxmenu, .toast')) clearTabSel();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeMenu(); if (!$('#editor')) { clearSelection(); clearTabSel(); } }
    const typing = e.target.closest?.('input, textarea, [contenteditable]') || $('#editor');
    if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && tabSel.size) { e.preventDefault(); closeTabsWithUndo(selTabs()); return; }
    const focusRow = e.target.closest?.('#space [data-id]');
    if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && (selected.size || focusRow)) {
      e.preventDefault(); deleteManyWithUndo(selected.size ? selectedTop() : [focusRow.dataset.id]);
    }
  });
  window.addEventListener('blur', () => { closeMenu(); closeGuide(); closeHistGuide(); });
  $('#main').addEventListener('scroll', closeMenu, { passive: true });
  const mac = /Mac/i.test(navigator.platform || navigator.userAgent);
  $('#kbd').textContent = mac ? '⌘K' : 'Ctrl K';
  const q = $('#q');
  q.addEventListener('input', () => search(q.value));
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, items.length - 1); highlight(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); highlight(); }
    else if (e.key === 'Enter') { e.preventDefault(); items[sel]?.act(); }
    else if (e.key === 'Escape') clearSearch();
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); q.focus(); q.select(); return; }
    if (e.key === '/' && document.activeElement !== q && !$('#editor')) { e.preventDefault(); q.focus(); }
  });
}
init();
