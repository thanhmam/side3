/* Pure search helpers for Side3. No chrome.*, no DOM. Loaded before sidepanel.js. */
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

/* Time phrases (folded) in either language, both accepted no matter the UI language. */
const TIME_WORDS = {
  'hom nay': 'today', 'today': 'today',
  'hom qua': 'yesterday', 'yesterday': 'yesterday',
  'tuan nay': 'thisWeek', 'this week': 'thisWeek',
  'tuan truoc': 'lastWeek', 'last week': 'lastWeek',
  'thang nay': 'thisMonth', 'this month': 'thisMonth',
  'thang truoc': 'lastMonth', 'last month': 'lastMonth',
  '7 ngay': 'd7', '7 days': 'd7',
  '30 ngay': 'd30', '30 days': 'd30',
};
const TIME_PHRASES = Object.keys(TIME_WORDS).sort((a, b) => b.length - a.length);
/* Scope tokens, matched on the folded token. */
const SCOPES = {
  '@tab': 'tab', '@tabs': 'tab',
  '@bm': 'bm', '@bookmark': 'bm', '@bookmarks': 'bm',
  '@ls': 'ls', '@history': 'ls', '@lichsu': 'ls',
};

/* Local midnight and calendar shifts, so a week survives DST. */
function startOfDay(ts) { const x = new Date(ts); x.setHours(0, 0, 0, 0); return x.getTime(); }
function addDays(ts, n) { const x = new Date(ts); x.setDate(x.getDate() + n); return x.getTime(); }
/* Monday 00:00 of the week containing ts. */
function startOfWeek(ts) {
  const x = new Date(startOfDay(ts));
  x.setDate(x.getDate() - (x.getDay() + 6) % 7);
  return x.getTime();
}
/* { start, end } in ms. Weeks start Monday. d7/d30 are exact 7/30 day spans. */
function timeRange(key, now = Date.now()) {
  const today0 = startOfDay(now);
  if (key === 'today') return { start: today0, end: now };
  if (key === 'yesterday') return { start: addDays(today0, -1), end: today0 };
  if (key === 'thisWeek') return { start: startOfWeek(now), end: now };
  if (key === 'lastWeek') return { start: addDays(startOfWeek(now), -7), end: startOfWeek(now) };
  if (key === 'thisMonth') { const s = new Date(now); s.setDate(1); s.setHours(0, 0, 0, 0); return { start: s.getTime(), end: now }; }
  if (key === 'lastMonth') {
    const e = new Date(now); e.setDate(1); e.setHours(0, 0, 0, 0);
    const s = new Date(e); s.setMonth(s.getMonth() - 1);
    return { start: s.getTime(), end: e.getTime() };
  }
  if (key === 'd7') return { start: now - 7 * 864e5, end: now };
  if (key === 'd30') return { start: now - 30 * 864e5, end: now };
  return null;
}

/* A scope token or time phrase becomes a chip only once a space follows it (or at the end when done).
   suppressed holds folded phrases the user just removed with Backspace. */
function parseQuery(text, opts) {
  const done = !!(opts && opts.done);
  const sup = (opts && opts.suppressed) || new Set();
  const src = text || '';
  const fk = foldKeep(src);
  const found = [];
  let i = 0;
  while (i < fk.length) {
    if (fk[i] === ' ') { i++; continue; }
    const start = i;
    const scopeTok = fk.slice(i).match(/^@[a-z0-9]+/);
    if (scopeTok && (start === 0 || fk[start - 1] === ' ')) {
      const tok = scopeTok[0];
      const after = start + tok.length;
      const atEnd = after >= fk.length;
      const space = !atEnd && fk[after] === ' ';
      if (SCOPES[tok] && (space || (done && atEnd)) && !sup.has(tok)) {
        found.push({ kind: 'scope', value: SCOPES[tok], start, end: space ? after + 1 : after, text: src.slice(start, after) });
        i = space ? after + 1 : after;
        continue;
      }
    }
    let timeHit = null;
    for (const p of TIME_PHRASES) {
      if (!fk.startsWith(p, start)) continue;
      const after = start + p.length;
      if (after < fk.length && /[a-z0-9]/.test(fk[after])) continue; // not a whole phrase
      const atEnd = after >= fk.length;
      const space = !atEnd && fk[after] === ' ';
      if (!(space || (done && atEnd))) continue;
      if (sup.has(p)) { timeHit = 'skip'; break; }
      timeHit = { kind: 'time', value: TIME_WORDS[p], start, end: space ? after + 1 : after, text: src.slice(start, after) };
      break;
    }
    if (timeHit && timeHit !== 'skip') { found.push(timeHit); i = timeHit.end; continue; }
    const word = fk.slice(start).match(/^\S+/);
    i = start + (word ? word[0].length : 1);
  }
  let scope = null, time = null, scopeText = '', timeText = '';
  const cuts = [];
  for (const f of found) {
    if (f.kind === 'scope' && !scope) { scope = f.value; scopeText = f.text; cuts.push(f); }
    else if (f.kind === 'time' && !time) { time = f.value; timeText = f.text; cuts.push(f); }
  }
  let rest = '', last = 0;
  for (const c of cuts.sort((a, b) => a.start - b.start)) { rest += src.slice(last, c.start); last = c.end; }
  rest += src.slice(last);
  rest = rest.replace(/\s+/g, ' ').trim();
  const pending = /^@[a-z0-9]*$/.test(fold(src.trim())) && !scope;
  return { scope, time, rest, pending, scopeText, timeText };
}

/* Frecency multiplier, about 1–3.6, so a clearly better text match still wins. */
function boost(sig, now) {
  const age = sig.last ? (now - sig.last) / 864e5 : Infinity;
  const rec = age < 1 ? 1 : age < 7 ? 0.6 : age < 30 ? 0.3 : age < 90 ? 0.1 : 0;
  return 1 + 0.35 * Math.min(Math.log2(1 + (sig.visits || 0) + 2 * (sig.opens || 0)), 4.3)
    + 0.3 * Math.min(sig.typed || 0, 5) / 5 + 0.5 * rec + (sig.bookmarked ? 0.3 : 0);
}

const WD_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/* Short date for a result row. Words live here, not in chrome.i18n, so tests can call it. */
function whenLabel(ts, lang, now = Date.now()) {
  const d = new Date(ts), n = new Date(now);
  const day0 = startOfDay(d), now0 = startOfDay(n);
  const diff = Math.round((now0 - day0) / 864e5);
  const vi = lang === 'vi';
  if (diff === 0) return vi ? 'hôm nay' : 'today';
  if (diff === 1) return vi ? 'hôm qua' : 'yesterday';
  const dm = vi ? d.getDate() + '/' + (d.getMonth() + 1) : MO_EN[d.getMonth()] + ' ' + d.getDate();
  const year = d.getFullYear() !== n.getFullYear() ? (vi ? '/' + d.getFullYear() : ' ' + d.getFullYear()) : '';
  if (diff > 1 && diff <= 6) return (vi ? WD_VI[d.getDay()] : WD_EN[d.getDay()]) + ' ' + dm + year;
  return dm + year;
}

/* First word is a keyword → the bookmark URL, with %s filled from the rest. */
function resolveKeyword(text, keywords) {
  if (!text || !keywords) return null;
  const parts = String(text).trim().split(/\s+/);
  const keyword = fold(parts[0]);
  const url = keyword && keywords[keyword];
  if (!url) return null;
  const rest = parts.slice(1).join(' ');
  return { keyword, url, rest, target: url.replaceAll('%s', encodeURIComponent(rest)) };
}

/* Markdown for a bookmark folder. level 2 is ##. selected (a Set of ids) keeps only those items, plus the headings above them. */
function markdownTree(node, level = 2, selected) {
  const sel = selected && selected.size ? selected : null;
  const lines = [];
  const label = (s, fallback) => (String(s || '').replace(/[\[\]]/g, '').trim() || fallback || '');
  const wanted = (n) => {
    if (!sel) return true;
    if (sel.has(n.id)) return true;
    return (n.children || []).some(wanted);
  };
  const walk = (n, lv, force) => {
    const all = force || (sel && sel.has(n.id));
    if (n.url) {
      if (sel && !all && !sel.has(n.id)) return;
      lines.push('- [' + label(n.title, n.url) + '](' + n.url + ')');
      return;
    }
    if (sel && !all && !wanted(n)) return;
    lines.push('#'.repeat(Math.min(lv, 6)) + ' ' + (n.title || ''));
    for (const c of n.children || []) walk(c, lv + 1, all);
  };
  walk(node, level, false);
  return lines.join('\n').trim();
}
/* Links that share a normalised URL. The earliest dateAdded is the one to keep. */
function duplicateGroups(links, normFn) {
  const groups = new Map();
  for (const it of links) {
    const k = normFn(it.url || '');
    if (!k) continue;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(it);
  }
  return [...groups.values()].filter((g) => g.length > 1).map((items) => {
    const ordered = [...items].sort((a, b) => (a.dateAdded || 0) - (b.dateAdded || 0) || String(a.id).localeCompare(String(b.id)));
    return { keepId: ordered[0].id, items: ordered };
  });
}
/* Folders with no links inside, not counting a folder whose parent is already empty. */
function emptyFolders(root) {
  const out = [];
  const count = (n) => (n.url ? 1 : (n.children || []).reduce((s, c) => s + count(c), 0));
  const walk = (n, isRoot) => {
    if (n.url) return;
    if (!isRoot && count(n) === 0) { out.push(n); return; }
    for (const c of n.children || []) walk(c, false);
  };
  walk(root, true);
  return out;
}

/* Unread count a site puts in its title: "(3) WhatsApp", "[2] Chat", "Inbox (1,234) - … - Gmail", "3 unread", "5 chưa đọc".
   strict: only a count at the start, for ordinary tabs whose titles hold numbers for other reasons.
   Returns a number (99+ is 100) or null. */
function parseCount(title, opts) {
  const t = String(title || '').trim();
  const num = (d, plus) => +String(d).replace(/[.,]/g, '') + (plus ? 1 : 0);
  let m = t.match(/^[(\[]\s*(\d{1,4})(\+?)\s*[)\]]/);
  if (m) return num(m[1], m[2]);
  if (opts && opts.strict) return null;
  m = t.match(/\((\d{1,3}(?:[.,]\d{3})*)(\+?)\)/); // 1–3 digits, so "Report (2026)" is not a count
  if (m) return num(m[1], m[2]);
  m = fold(t).match(/(?:^|\D)(\d{1,4})\+?\s+(?:unread|new|chua doc|moi)\b/);
  return m ? +m[1] : null;
}
/* A title change that is only a running clock or a percentage ("12:04", "45%") is not news. */
const NOISE = /\d{1,2}:\d{2}(?::\d{2})?|\d{1,3}(?:[.,]\d+)?\s?%/g;
function isNoiseChange(a, b) { return String(a || '').replace(NOISE, '#') === String(b || '').replace(NOISE, '#'); }

/* Next activity entry for one tab update. prev is the stored entry or undefined.
   e: { title, icon, page, status, tabStatus, inView, audible, now } → { t, i, u, s, f, r, p }.
   s changes only when the tab is in view, or when the count goes down. Loading and
   SETTLE store the title and icon and never raise s or set the dot.
   p is the last time the tab was audible (0 if never). While it is audible, and for
   5 s after, a title or favicon change does not set the dot. Counts still do. */
const SETTLE = 10000, LOADING = 9e15; // r = LOADING while the tab loads, then now + SETTLE
const countOf = (title) => parseCount(title) || 0;
function markSeen(a) { a.s = countOf(a.t); a.f = false; }
function actStep(prev, e) {
  const now = e.now, title = e.title, icon = e.icon, c = countOf(title);
  let a;
  if (prev && prev.u === e.page) a = { t: prev.t, i: prev.i, u: prev.u, s: prev.s, f: prev.f, r: prev.r, p: prev.p || 0 };
  else a = { t: title, i: icon, u: e.page, s: prev ? Math.min(prev.s, c) : 0, f: false, r: now + SETTLE, p: (prev && prev.p) || 0 }; // new page: keep the old seen count, capped; first sight is 0
  if (e.audible) a.p = now;
  if (e.status === 'loading') a.r = LOADING;
  else if (e.status === 'complete' || (a.r === LOADING && e.tabStatus === 'complete')) a.r = now + SETTLE;
  if (e.inView) { a.t = title; a.i = icon; markSeen(a); return a; }
  if (now < a.r) { if (c < a.s) a.s = c; a.t = title; a.i = icon; return a; } // settling: never raise s, never set f
  const was = countOf(a.t);
  if (c < a.s) a.s = c; // read somewhere else
  const changed = ((title !== a.t && !isNoiseChange(a.t, title)) || (!!icon && !!a.i && icon !== a.i)) && !e.audible && now - (a.p || 0) >= 5000;
  if (c < was) a.f = false;
  else if (changed && c === was) a.f = true; // a higher count is the badge's job, not the dot's
  a.t = title; a.i = icon;
  return a;
}

/* nodes: chrome.bookmarks.getChildren('0'). Returns { main, local }.
   Main is the syncing bookmarks bar, else the first bookmarks bar, else '1' when Chrome has no folderType.
   Local is another bookmarks bar with syncing false, and only when main is the syncing one. */
function pickBars(nodes) {
  const list = nodes || [];
  if (!list.some((n) => n.folderType)) return { main: '1', local: null };
  const bars = list.filter((n) => n.folderType === 'bookmarks-bar');
  const synced = bars.find((n) => n.syncing === true);
  const main = synced || bars[0];
  if (!main) return { main: '1', local: null };
  const local = synced && bars.find((n) => n.syncing === false && n.id !== synced.id);
  return { main: main.id, local: local ? local.id : null };
}

if (typeof module !== 'undefined') module.exports = { fold, foldKeep, within1, wordScore, score, parseQuery, timeRange, boost, whenLabel, resolveKeyword, markdownTree, duplicateGroups, emptyFolders, parseCount, isNoiseChange, pickBars, actStep, markSeen, SETTLE, LOADING };
