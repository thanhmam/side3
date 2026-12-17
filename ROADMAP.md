# Side3 roadmap

From the December 2026 review: what to build next, in order. Each phase ships as its own version.
Status: ✅ done · 🔨 in progress · ⏳ next · 💭 still being decided.

## 1.3.9 — Faster with big Collections ✅

A tab event (a page loading, a title changing) rebuilt the whole bookmark tree, and every folder's contents were built even while closed. With Collections of hundreds of bookmarks that is hundreds of rows rebuilt on every page load.

- Tab events only refresh the tab list and the "open" dots on bookmarks and Favorites; the tree is rebuilt only when bookmarks change.
- A folder's contents are built the first time it is opened.

## 1.4.0 — Drag and drop, and the keyboard ✅

- **Spring-loaded folders**: hold a drag over a closed folder for a moment and it opens, so you can drop deep inside.
- **Undo for moves**: moving bookmarks to another folder, Collection or Favorites shows Undo, like delete already does.
- **Keyboard in the tree**: ↑ ↓ to move, → ← to open and close folders, Enter to open (⌘Enter in the background), Space to select, Shift+↑ ↓ to extend, ⌘A to select all, F2 to rename, Delete to delete. Rows get tree roles for screen readers, and keyboard focus survives a re-render.

## 1.5.0 — Tabs catch up with bookmarks ✅

- Select several tabs (⌘/Shift+click) and drag them into a folder, close them or group them.
- Duplicate tabs: a hint and one click to close the extras.
- Sleep tabs (`chrome.tabs.discard`): one tab, a group, or all other tabs. Sleeping idle tabs automatically is left to Chrome's own Memory Saver.
- "Save and close" a tab group into a Collection folder.

## 1.6.0 — First run and search ✅

- A welcome card when the Bookmarks Bar has no folders: what Collections are, and "Make a Collection from my open tabs".
- Fuzzy search (typos, word order).
- Optional history search. `history` is an *optional* permission: Chrome asks only when the user clicks "Also search your browsing history…", so updating Side3 asks nobody for anything.
- Fuzzy search ignores Vietnamese accents (ke hoach → Kế hoạch).

## 1.7.0 — Search: frecency, scopes and keywords ✅

- Results you open often and recently come first.
- `@tab`, `@bm` and `@ls`, plus a time word (today, last week, hôm nay, tuần trước…), narrow the search and become tags in the box.
- A bookmark keyword (set in Edit) opens that bookmark from search. `%s` in the link is replaced by the words typed after the keyword.
- History search reads all of Chrome's on-device history (90 days), not only the latest 3000 pages.

## 1.8.0 — Tidy Collections ✅

- Right-click a Collection or folder: Sort, Copy as Markdown, Tidy Collection.
- Sort writes a new order into Bookmarks (name or date) and can be undone. It is not a view mode.
- Copy as Markdown. A selection copies only what is selected.
- Tidy: duplicate URLs (keep the earliest), delete empty folders, move asleep pages into `99 Archive`. One Undo for the whole pass. Asleep means saved more than 3 months ago and not opened in the last 3 months.

## 1.9.1 — Move from the right-click menu ✅

- Right-click a bookmark, folder, Collection or a multi-selection and choose Move to….
- The destination picker is the same one as Save to…. A folder moves with its contents, and cannot be dropped into itself. Undo when it leaves its old folder.

## 1.9.0 — History, Recently closed, Read later ✅

- A clock beside search opens three sections. Esc or the clock again returns. The search box filters the open section.
- History grouped by day, and by site when a site has two or more pages. Save into a folder, or delete. Deleting history cannot be undone; forgetting a whole site asks first.
- Recently closed: up to 25 tabs and windows, plus other devices when sync is on. Optional `sessions` permission, asked the first time you open it.
- Read later is Chrome's reading list. Optional `readingList` permission, asked the same way. Updating to 1.9 asks for nothing by itself.

## 1.10.0 — Unread badges ✅

- Like Arc: a Favorite or pinned tab that gets something new while you are elsewhere shows a red count, read from the site's title, or a dot when its title or icon changed in the background. Tab rows show the count. Showing the tab clears it.
- A count shows only when it went up since you last looked, so old unread mail stays quiet.
- Noticed by the background worker, so it works while the panel is closed. Off per site (right-click) or for all (⋯). No new permissions.

## 1.10.1 — Two Bookmarks Bars ✅

Chrome can keep two Bookmarks Bars: one in the Google Account (`syncing: true`) and one only on this computer. Side3 used to read only the folder with id `1`.

- The account bar is the main bar. The local bar is shown after it when both exist. One bar, which is most people, looks the same as before.
- Favorites and Collections from both bars are listed, main first. A local item has a laptop icon and its tooltip says it is only on this computer.
- New Collections, Favorites, Save to… and 99 Archive go to the account bar. Dragging reorders inside the item's own bar. Dropping a tab on Favorites adds it to the account bar.
- Right-click a local Favorite or Collection to move it to the Google Account. Undo puts it back.
- The first time both bars have bookmarks, a note explains this. Dismissing it is remembered on this device. No new permissions.

## 1.10.2 — Badges that were already there ✅

- The seen count changes only when you look at the tab, or when the count goes down. A tab first seen in the background starts at 0, so a count already in the title shows; a new page keeps the previous seen count, capped at the new one.
- While a page loads and for 10 s after, only the dot is suppressed: the title and icon are stored, the seen count can fall but never rise, and a count that arrives then still shows. No new permissions.
- A tab playing sound (SoundCloud, YouTube, Spotify) no longer gets the new-activity dot when it changes track.
- Favorite tiles are shorter (38 px); an open page shows as an accent bottom edge instead of a dot, and the page you are on gets an accent ring.

## AI 💭 still being decided

On-device only (Chrome's built-in Gemini Nano through the Prompt and Summarizer APIs): no key, no cost, nothing leaves the computer, so the privacy policy stays true. It only runs on capable machines, so every AI feature must be optional.

Ideas, most useful first:

1. **Tidy a Collection**: select bookmarks, get suggested folders and names, preview, apply, Undo.
2. **Save to the right folder**: ＋ on a tab suggests the best folder instead of the Collection's top level.
3. **Search by meaning**: "the Punkga marketing doc from last week".
4. **Short titles**: "Log In ‹ Davidress — WordPress" → "Davidress admin" (asks first).
5. **Quick summary** of a tab from its right-click menu.
6. **Group tabs**: suggested tab groups (Chrome's own "Organize tabs" already does this, so last).

Open questions: which one first, how many users have hardware that runs it, and how to word it on the Store listing.
