const test = require('node:test');
const assert = require('node:assert/strict');
const { fold, parseQuery, timeRange, boost, whenLabel, resolveKeyword, markdownTree, duplicateGroups, emptyFolders, parseCount, isNoiseChange, pickBars, actStep, SETTLE, LOADING } = require('../extension/query.js');

test('folding Vietnamese', () => {
  assert.equal(fold('Kế hoạch'), 'ke hoach');
  assert.equal(fold('đ'), 'd');
  assert.equal(fold('Đ'), 'd');
});

test('every time word in both languages', () => {
  const phrases = {
    'hom nay': 'today', today: 'today',
    'hom qua': 'yesterday', yesterday: 'yesterday',
    'tuan nay': 'thisWeek', 'this week': 'thisWeek',
    'tuan truoc': 'lastWeek', 'last week': 'lastWeek',
    'thang nay': 'thisMonth', 'this month': 'thisMonth',
    'thang truoc': 'lastMonth', 'last month': 'lastMonth',
    '7 ngay': 'd7', '7 days': 'd7',
    '30 ngay': 'd30', '30 days': 'd30',
  };
  for (const [phrase, key] of Object.entries(phrases)) {
    assert.equal(parseQuery(phrase + ' x').time, key, phrase);
  }
  assert.equal(parseQuery('hom').time, null);
  assert.equal(parseQuery('hôm nay ăn gì').time, 'today');
  assert.equal(parseQuery('hôm nay ăn gì').rest, 'ăn gì');
});

test('parseQuery converts only after a space, and at the end when done', () => {
  assert.equal(parseQuery('hom nay').time, null);
  assert.equal(parseQuery('hom nay ').time, 'today');
  assert.equal(parseQuery('hom nay', { done: true }).time, 'today');
  assert.equal(parseQuery('hom nay', { done: true }).rest, '');
  const both = parseQuery('@ls tuần trước hợp đồng');
  assert.equal(both.scope, 'ls');
  assert.equal(both.time, 'lastWeek');
  assert.equal(both.rest, 'hợp đồng');
  assert.equal(both.pending, false);
});

test('@b is pending and a suppressed phrase does not convert', () => {
  const pending = parseQuery('@b');
  assert.equal(pending.pending, true);
  assert.equal(pending.scope, null);
  assert.equal(parseQuery('@').pending, true);
  assert.equal(parseQuery('@bm figma').scope, 'bm');
  assert.equal(parseQuery('@bm figma').pending, false);
  const sup = new Set(['hom nay']);
  const kept = parseQuery('hôm nay ăn gì', { suppressed: sup });
  assert.equal(kept.time, null);
  assert.equal(kept.rest, 'hôm nay ăn gì');
  assert.equal(parseQuery('@ls hôm nay', { suppressed: sup }).scope, 'ls');
  assert.equal(parseQuery('@ls hôm nay', { suppressed: sup }).time, null);
});

test('week boundaries: Monday, Sunday, month end and year end', () => {
  const mon = new Date(2026, 11, 14, 15, 0, 0); // Monday
  const tw = timeRange('thisWeek', mon.getTime());
  assert.equal(new Date(tw.start).getDay(), 1);
  assert.equal(new Date(tw.start).getDate(), 14);
  assert.equal(new Date(tw.start).getHours(), 0);
  assert.equal(tw.end, mon.getTime());
  const lw = timeRange('lastWeek', mon.getTime());
  assert.equal(new Date(lw.start).getDate(), 7);
  assert.equal(new Date(lw.end).getTime(), new Date(tw.start).getTime());

  const sun = new Date(2026, 11, 13, 23, 0, 0); // Sunday
  const tws = timeRange('thisWeek', sun.getTime());
  assert.equal(new Date(tws.start).getDate(), 7);
  assert.equal(new Date(tws.start).getMonth(), 11);
  const lws = timeRange('lastWeek', sun.getTime());
  assert.equal(new Date(lws.start).getMonth(), 10);
  assert.equal(new Date(lws.start).getDate(), 30);
  assert.equal(new Date(lws.end).getDate(), 7);

  const mar = new Date(2026, 2, 1, 8, 0, 0);
  const lm = timeRange('lastMonth', mar.getTime());
  assert.equal(new Date(lm.start).getMonth(), 1);
  assert.equal(new Date(lm.start).getDate(), 1);
  assert.equal(new Date(lm.end).getMonth(), 2);
  assert.equal(new Date(lm.end).getDate(), 1);

  const jan = new Date(2026, 0, 1, 12, 0, 0);
  const ly = timeRange('lastMonth', jan.getTime());
  assert.equal(new Date(ly.start).getFullYear(), 2025);
  assert.equal(new Date(ly.start).getMonth(), 11);
  assert.equal(new Date(ly.start).getDate(), 1);
  assert.equal(new Date(ly.end).getFullYear(), 2026);
  assert.equal(new Date(ly.end).getMonth(), 0);
  const wy = timeRange('thisWeek', jan.getTime());
  assert.equal(new Date(wy.start).getFullYear(), 2025);
  assert.equal(new Date(wy.start).getMonth(), 11);
  assert.equal(new Date(wy.start).getDate(), 29);

  const today = timeRange('today', mon.getTime());
  const yday = timeRange('yesterday', mon.getTime());
  assert.equal(new Date(today.start).getDate(), 14);
  assert.equal(yday.end, today.start);
  assert.equal(new Date(yday.start).getDate(), 13);
  const d7 = timeRange('d7', mon.getTime());
  assert.equal(d7.end, mon.getTime());
  assert.equal(d7.start, mon.getTime() - 7 * 864e5);
});

test('boost: visited often today beats one visit a month ago', () => {
  const now = Date.now();
  const often = boost({ visits: 20, typed: 0, last: now, opens: 0, bookmarked: false }, now);
  const once = boost({ visits: 1, typed: 0, last: now - 30 * 864e5, opens: 0, bookmarked: false }, now);
  assert.ok(often > once);
  assert.ok(often < 4);
  assert.ok(once >= 1);
});

test('whenLabel', () => {
  const now = new Date(2026, 11, 14, 15, 0, 0).getTime();
  assert.equal(whenLabel(now, 'en', now), 'today');
  assert.equal(whenLabel(now, 'vi', now), 'hôm nay');
  assert.equal(whenLabel(new Date(2026, 11, 13, 12).getTime(), 'en', now), 'yesterday');
  assert.equal(whenLabel(new Date(2026, 11, 10, 12).getTime(), 'en', now), 'Thu Dec 10');
  assert.equal(whenLabel(new Date(2026, 11, 10, 12).getTime(), 'vi', now), 'T5 10/12');
  assert.equal(whenLabel(new Date(2026, 11, 1, 12).getTime(), 'vi', now), '1/12');
  assert.equal(whenLabel(new Date(2026, 11, 1, 12).getTime(), 'en', now), 'Dec 1');
  assert.equal(whenLabel(new Date(2025, 11, 1, 12).getTime(), 'vi', now), '1/12/2025');
  assert.equal(whenLabel(new Date(2025, 11, 1, 12).getTime(), 'en', now), 'Dec 1 2025');
});

test('resolveKeyword with and without %s, accents in the rest', () => {
  const keywords = { wiki: 'https://vi.wikipedia.org/wiki/%s', jira: 'https://jira.example/' };
  const wiki = resolveKeyword('wiki Đà Lạt', keywords);
  assert.equal(wiki.keyword, 'wiki');
  assert.equal(wiki.rest, 'Đà Lạt');
  assert.equal(wiki.target, 'https://vi.wikipedia.org/wiki/%C4%90%C3%A0%20L%E1%BA%A1t');
  const jira = resolveKeyword('Jira', keywords);
  assert.equal(jira.target, 'https://jira.example/');
  assert.equal(jira.rest, '');
  assert.equal(resolveKeyword('nope', keywords), null);
  assert.equal(resolveKeyword('', keywords), null);
});

test('markdownTree uses headings and keeps a selection', () => {
  const tree = {
    id: 'r', title: '02 Tools', children: [
      { id: 'a', title: 'Công việc', children: [
        { id: '1', title: 'Jira', url: 'https://jira.example/' },
        { id: '2', title: 'Lark', url: 'https://lark.example/' },
      ] },
      { id: 'b', title: 'Thiết kế', children: [
        { id: '3', title: 'Coolors', url: 'https://coolors.co' },
      ] },
    ],
  };
  const all = markdownTree(tree, 2);
  assert.match(all, /^## 02 Tools\n### Công việc\n- \[Jira\]/);
  assert.match(all, /### Thiết kế\n- \[Coolors\]\(https:\/\/coolors\.co\)$/);
  const some = markdownTree(tree, 2, new Set(['2']));
  assert.equal(some.includes('Jira'), false);
  assert.match(some, /### Công việc\n- \[Lark\]/);
  assert.equal(some.includes('Thiết kế'), false);
});

test('duplicateGroups keeps the earliest and emptyFolders skips nested empties', () => {
  const groups = duplicateGroups([
    { id: 'b', url: 'https://a.com/x/', dateAdded: 20 },
    { id: 'a', url: 'https://a.com/x', dateAdded: 10 },
    { id: 'c', url: 'https://b.com', dateAdded: 5 },
  ], (u) => u.replace(/\/$/, ''));
  assert.equal(groups.length, 1);
  assert.equal(groups[0].keepId, 'a');
  const root = { id: 'r', children: [
    { id: 'e1', children: [{ id: 'e2', children: [] }] },
    { id: 'full', children: [{ id: 'l', url: 'https://a.com' }, { id: 'e3', children: [] }] },
  ] };
  assert.deepEqual(emptyFolders(root).map((n) => n.id), ['e1', 'e3']);
});

test('parseCount reads the unread count sites put in their title', () => {
  assert.equal(parseCount('(3) WhatsApp'), 3);
  assert.equal(parseCount('(2) Messenger'), 2);
  assert.equal(parseCount('[5] Chat'), 5);
  assert.equal(parseCount('(1) Discord | #general | Team'), 1);
  assert.equal(parseCount('Inbox (12) - me@example.com - Gmail'), 12);
  assert.equal(parseCount('Inbox (1,234) - me@example.com - Gmail'), 1234);
  assert.equal(parseCount('(99+) Facebook'), 100);
  assert.equal(parseCount('3 unread messages'), 3);
  assert.equal(parseCount('Zalo - 5 tin chưa đọc'), null);
  assert.equal(parseCount('5 chưa đọc · Zalo'), 5);
  assert.equal(parseCount('2 mới'), 2);
  assert.equal(parseCount('(0) Messenger'), 0);
  assert.equal(parseCount('WhatsApp'), null);
  assert.equal(parseCount('Report (2026)'), null);
  assert.equal(parseCount('Version (1.5) notes'), null);
  assert.equal(parseCount(''), null);
});

test('parseCount strict only trusts a count at the start', () => {
  assert.equal(parseCount('(4) WhatsApp', { strict: true }), 4);
  assert.equal(parseCount('Inbox (12) - Gmail', { strict: true }), null);
  assert.equal(parseCount('Episode (12) - Show', { strict: true }), null);
  assert.equal(parseCount('3 unread', { strict: true }), null);
});

test('isNoiseChange ignores clocks and percentages only', () => {
  assert.equal(isNoiseChange('Focus 12:04', 'Focus 12:05'), true);
  assert.equal(isNoiseChange('05:23 - Pomodoro', '05:22 - Pomodoro'), true);
  assert.equal(isNoiseChange('Uploading 45%', 'Uploading 46%'), true);
  assert.equal(isNoiseChange('Messenger', 'Lan sent you a message'), false);
  assert.equal(isNoiseChange('(1) Chat', '(2) Chat'), false);
});

const ACT_PAGE = 'https://www.facebook.com/';
function actEv(over) {
  return { title: '(1) Facebook', icon: 'ic', page: ACT_PAGE, tabStatus: 'complete', inView: false, now: 1e12, ...over };
}

test('actStep: first sighting in the background starts unseen', () => {
  const a = actStep(undefined, actEv({ status: 'complete' }));
  assert.equal(a.s, 0);
  assert.equal(a.f, false);
  assert.equal(a.t, '(1) Facebook');
});

test('actStep: first sighting in view is already seen', () => {
  const a = actStep(undefined, actEv({ status: 'complete', inView: true }));
  assert.equal(a.s, 1);
  assert.equal(a.f, false);
});

test('actStep: a count that arrives while settling is not seen and not a dot', () => {
  const now = 1e12, page = 'https://www.messenger.com/';
  let a = actStep(undefined, actEv({ title: 'Messenger', page, status: 'complete', now }));
  assert.equal(a.r, now + SETTLE);
  a = actStep(a, actEv({ title: '(1) Messenger', page, now: now + 1500 }));
  assert.equal(a.s, 0);
  assert.equal(a.f, false);
  const loading = actStep(undefined, actEv({ title: 'Messenger', page, status: 'loading', tabStatus: 'loading', now }));
  assert.equal(loading.r, LOADING);
  const done = actStep(loading, actEv({ title: '(1) Messenger', page, tabStatus: 'complete', now: now + 200 }));
  assert.equal(done.r, now + 200 + SETTLE);
  assert.equal(done.s, 0);
  assert.equal(done.f, false);
});

test('actStep: after settling, a title change dots and a higher count does not', () => {
  const now = 1e12, page = 'https://www.messenger.com/';
  let a = actStep({ t: 'Messenger', i: 'ic', u: page, s: 0, f: false, r: now - 1 }, actEv({ title: 'Lan sent you a message', page, now }));
  assert.equal(a.f, true);
  assert.equal(a.s, 0);
  a = actStep(a, actEv({ title: '(1) Messenger', page, now: now + 1000 }));
  assert.equal(a.f, true);
  assert.equal(a.s, 0);
  const up = actStep({ t: '(1) Chat', i: 'ic', u: page, s: 1, f: false, r: now - 1 }, actEv({ title: '(2) Chat', page, now: now + 12500 }));
  assert.equal(up.f, false);
  assert.equal(up.s, 1);
});

test('actStep: looking at the tab marks it seen', () => {
  const a = actStep({ t: '(1) Facebook', i: 'ic', u: ACT_PAGE, s: 0, f: true, r: 1e12 }, actEv({ title: '(4) Facebook', inView: true }));
  assert.equal(a.s, 4);
  assert.equal(a.f, false);
});

test('actStep: a lower count in the background lowers s', () => {
  const now = 1e12, page = 'https://mail.google.com/';
  const a = actStep({ t: '(5) Inbox', i: 'ic', u: page, s: 5, f: true, r: now - 1 }, actEv({ title: '(2) Inbox', page, now }));
  assert.equal(a.s, 2);
  assert.equal(a.f, false);
  const mid = actStep({ t: '(5) Inbox', i: 'ic', u: page, s: 5, f: false, r: now + SETTLE }, actEv({ title: '(3) Inbox', page, now: now + 1500 }));
  assert.equal(mid.s, 3);
  assert.equal(mid.f, false);
});

test('actStep: a new page keeps the old s, capped at the new count', () => {
  const prev = { t: '(9) Old', i: 'o', u: 'https://old.example/', s: 5, f: true, r: 1e12 };
  const hi = actStep(prev, actEv({ title: '(2) X', icon: 'x', page: 'https://x.com/', status: 'complete' }));
  assert.equal(hi.s, 2);
  assert.equal(hi.f, false);
  assert.equal(prev.s, 5);
  const lo = actStep({ ...prev, s: 0 }, actEv({ title: '(2) X', icon: 'x', page: 'https://x.com/', status: 'complete' }));
  assert.equal(lo.s, 0);
});

test('actStep: a clock-only change after settling is not a dot', () => {
  const now = 1e12, page = 'https://focus.example/';
  const a = actStep({ t: 'Focus 12:04', i: 'ic', u: page, s: 0, f: false, r: now - SETTLE }, actEv({ title: 'Focus 12:05', page, now }));
  assert.equal(a.f, false);
  assert.equal(a.s, 0);
  assert.equal(a.t, 'Focus 12:05');
});

test('actStep: a title change while audible, or within 5 s after, is not a dot', () => {
  const now = 1e12, page = 'https://soundcloud.com/';
  const prev = { t: 'Track A', i: 'play', u: page, s: 0, f: false, r: now - 1, p: 0 };
  const playing = actStep(prev, actEv({ title: 'Track B', icon: 'pause', page, audible: true, now }));
  assert.equal(playing.f, false);
  assert.equal(playing.p, now);
  const soon = actStep(playing, actEv({ title: 'Track C', page, now: now + 3000 }));
  assert.equal(soon.f, false);
  const later = actStep(playing, actEv({ title: 'Track C', page, now: now + 6000 }));
  assert.equal(later.f, true);
});

test('actStep: a higher count while audible still leaves s below it', () => {
  const now = 1e12, page = 'https://www.youtube.com/';
  const up = actStep({ t: '(1) Chat', i: 'ic', u: page, s: 1, f: false, r: now - 1 }, actEv({ title: '(2) Chat', page, audible: true, now }));
  assert.equal(up.s, 1);
  assert.ok(up.s < 2);
});

test('pickBars: account bar, local bar, old Chrome', () => {
  assert.deepEqual(pickBars([{ id: '1' }, { id: '2' }]), { main: '1', local: null });
  assert.deepEqual(pickBars([{ id: '1', folderType: 'bookmarks-bar', syncing: false }]), { main: '1', local: null });
  assert.deepEqual(pickBars([
    { id: '1', folderType: 'bookmarks-bar', syncing: false },
    { id: '7', folderType: 'bookmarks-bar', syncing: true },
    { id: '2', folderType: 'other' },
  ]), { main: '7', local: '1' });
  assert.deepEqual(pickBars([{ id: '7', folderType: 'bookmarks-bar', syncing: true }]), { main: '7', local: null });
  assert.deepEqual(pickBars([]), { main: '1', local: null });
});
