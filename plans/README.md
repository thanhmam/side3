# Side3 implementation plans

Plans written for a coding agent (or a person) to carry out one task at a time. Each ships as its own version.

| Version | Plan | Status |
|---|---|---|
| 1.7.0 | [Search: frecency, @ scopes + time, bookmark keywords, whole history](1.7-search.md) | ✅ shipped |
| 1.8.0 | Tidy Collections: duplicates, empty folders, stale bookmarks, sort, copy as Markdown (plan file not kept) | ✅ shipped |
| 1.9.0 | History screen: history, recently closed, Read later (plan file not kept) | ✅ shipped |
| 1.10.0 | [Activity on tabs: unread counts and "something new" dots](1.10-activity.md) | ✅ shipped (decisions A red, B, C) |
| 1.10.1 | [Two Bookmarks Bars: account and this computer](1.10.1-two-bars.md) | ✅ shipped (option A, show both) |
| 1.10.2 | [Unread badges that were already there](1.10.2-badges.md) | ✅ shipped |

## Designs

The approved mockups are in [`design/canvas-1.7-1.9/`](../design/canvas-1.7-1.9) (Claude design canvas source: one `.dc.html` per screen, layout and review notes in `canvas.json`; labels in Vietnamese). Each plan names the screen it implements. The live canvas (private to the owner) is https://claude.ai/artifact/5dwZPdrSFCzeENzhec9taA.

| Screen file | Shows |
|---|---|
| `Main.dc.html` | 1.7 · typing `@`: scope suggestions, time words, examples |
| `SearchFilter.dc.html` | 1.7 · scope and time as chips in the search box, results with "date · N visits" |
| `KeywordEdit.dc.html` | 1.7 · Edit bookmark dialog with the new Keyword field |
| `KeywordGo.dc.html` | 1.7 · typing a keyword: the bookmark is first, Enter opens it |
| `SortMenu.dc.html` | 1.8 · Collection right-click menu: Sort, Copy as Markdown, Tidy… |
| `Tidy.dc.html`, `TidyStale.dc.html` | 1.8 · the Tidy dialog (duplicates open; stale open) |
| `History.dc.html` | 1.9 · History screen, grouped by day and site, row menu |
| `Closed.dc.html`, `ClosedAsk.dc.html` | 1.9 · Recently closed, and its permission card |
| `Reading.dc.html` | 1.9 · Read later (Chrome's Reading List) |

## Rules for whoever builds this

- **Read first**: `extension/sidepanel.js` (all UI and logic), `extension/sidepanel.css` (design tokens at the top), `extension/sidepanel.html`, `extension/_locales/{en,vi}/messages.json`, `design/DESIGN.md`.
- **No build step, no frameworks, no npm dependencies in the extension.** Plain MV3 JavaScript, like the existing code. Match its style: small helpers (`$`, `el`, `ico`, `iconBtn`, `T`, `toast`), terse comments, no classes.
- **Every user-visible string goes through `T('key')`** and gets an entry in **both** `_locales/en/messages.json` and `_locales/vi/messages.json`. The plans list the exact strings. Positional `$1`, `$2` work in messages (see `pickGroupSub`).
- **Colors, radii and type only from the CSS tokens** (`--accent`, `--accent-soft`, `--line`, `--muted`, `--r`, `--fs-xs`…). Reuse existing classes (`.row`, `.row.two`, `.path`, `.btn`, `.btn-ic`, `.chip`, `.guide`, `.g-steps`, `.toast`, `.ctxmenu .mi`) before adding new ones.
- **Permissions**: 1.7 and 1.8 add none. 1.9 adds `sessions` and `readingList` as **optional** permissions only, asked on first use (same pattern as `history` in 1.6.0). An update must never trigger a Chrome permission prompt.
- **Privacy**: nothing leaves the browser. Anything new that Side3 stores must be listed in `docs/privacy-policy.html` and the README permissions table.
- **Undo**: every change to bookmarks shows a toast with Undo (existing helpers: `toast`, `deleteManyWithUndo`, `restoreTree`, `snapshotParents`, `restoreOrder`, `batch`).
- **Release checklist** for each version: bump `version` in `extension/manifest.json`; add the top entry in `CHANGELOG.md` (same style as the existing entries); update the README feature list; mark the phase ✅ in `ROADMAP.md` and in the table above; build the zip like `side3-1.6.3.zip` (zip of the `extension` folder contents).
- **Test** by loading `extension/` unpacked in Chrome (`chrome://extensions` → Developer mode → Load unpacked) and walking the plan's checklist, in English and in Vietnamese (start Chrome with `--lang=vi` to switch), light and dark.
- **Commits**: one per task, message like `1.7.0: scope chips in the search box`. Don't change files a task doesn't need.

## Backlog: check before or alongside 1.7

**Bookmarks Bar id.** Shipped in 1.10.1. `sidepanel.js` used to hard-code `const BAR_ID = '1'`. Since Chrome 134 the bookmarks API has `folderType` (`'bookmarks-bar'`, `'other'`, `'mobile'`, `'managed'`) and `syncing` on each node, because Chrome is splitting account (synced) bookmarks and local-only bookmarks into two subtrees ([Chrome blog](https://developer.chrome.com/blog/bookmarks-sync-changes)). A user signed in with account bookmarks may get **two** Bookmarks Bar nodes, and the synced one may not be id `'1'`. 1.10.1 finds the bar with `folderType === 'bookmarks-bar'` (falling back to `'1'` on older Chrome), prefers `syncing: true`, and shows the local bar as well.
