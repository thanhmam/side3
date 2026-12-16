<p align="center"><img src="extension/icons/128.png" width="88" alt="Side3 icon"></p>

<h1 align="center">Side3</h1>
<p align="center"><b>Arc-style vertical tabs, bookmarks and history in Chrome's side panel.</b><br>
Search without accents, tidy folders, reopen what you just closed, and read later. No account, no tracking.</p>
<p align="center"><b>Free & open source</b> · MIT · for Google Chrome</p>

<p align="center"><img src="docs/screenshot-1.jpg" width="760" alt="Side3 in Chrome's side panel"></p>

> **Why "Side3"?** In Vietnamese, "3" is *ba*, so Side3 reads *side-ba*, like "sidebar".

## Features

- **Vertical tabs**: every open tab in a clean list. Pinned tabs show as icons and each tab group gets its own collapsible card in its color.
- **Favorites**: links on your Bookmarks Bar become icon tiles at the top. Click ☆ on a tab to pin it, ★ to unpin. If Chrome also keeps a bar only on this computer, those links show too, with a laptop icon, and a new pin goes to your Google Account.
- **Unread badges**: when a Favorite or pinned tab gets a new message while you are elsewhere, its tile shows a red count (read from the site's title: WhatsApp, Messenger, Gmail…) or a dot when it changed in the background. Showing the tab clears it. Right-click to turn it off for a site.
- **Collections**: folders on your Bookmarks Bar become Collections. Switch with one click, browse nested folders, click ＋ on a tab to save it (✓ to remove), or drag a tab onto a folder. Folders on a local bar are included and marked the same way; a new Collection is saved to your account.
- **Right-click menu**: New folder (on empty space, a folder, a bookmark or a Collection), Open, Open in background tab, Rename, Move to…, Move to your Google Account (a Favorite or Collection only on this computer), Delete. Move to… picks a Collection or folder; a folder takes everything inside it.
- **Edit and delete in place**: right-click any bookmark, folder, Favorite or Collection to rename it, change its link or delete it. Hover a row for quick edit and delete buttons; every delete can be undone.
- **Drag and drop**: reorder Favorites, Collections, bookmarks, folders and tabs. Drop onto a folder or Collection to move it inside; drop a tab onto Favorites or a folder to save it.
- **Select several at once**: in a Collection, ⌘+click (Ctrl+click on Windows) picks bookmarks and folders, Shift+click picks a range. Drag any of them to move them all, or press Delete; right-click to open them all in background tabs.
- **Search** (⌘K): tabs, bookmarks and, if you allow it, history. Fuzzy, in any word order, without accents (ke hoach → Kế hoạch). Type @ to search only tabs (@tab), bookmarks (@bm) or history (@ls), and a time word (today, last week, hôm qua…) to search history from then. A matching folder shows its full path and the pages inside it. Pages you open often and recently come first. ⌘/Ctrl+Enter opens a result in the background.
- **Tidy**: right-click a Collection or folder to sort it, copy it as Markdown, or tidy duplicates, empty folders and pages you have not opened in 3 months (moved to 99 Archive).
- **History**: the clock beside search opens History, Recently closed and Read later. The search box filters whichever section is open.
- **Keywords**: in a bookmark or Favorite's Edit dialog, set a keyword (jira). Type it in search and press Enter to open it. Put %s in the link and the words after the keyword replace it.
- **Tabs**: select several tabs (⌘/Shift+click) to save, group, sleep or close them together; close duplicate tabs in one click; save a tab group into a Collection and close it.
- **Keyboard**: in a Collection, ↑ ↓ to move, → ← to open and close folders, Enter to open, Space to select, F2 to rename, Delete to delete. Moves and deletes can be undone.
- **Smart opening**: a bookmark that's already open switches to its tab instead of opening a duplicate.
- **Instant search**: ⌘K / Ctrl+K (or `/`) searches open tabs and bookmarks together, jumps to a URL or searches Google.
- **Show / hide**: ⌘⇧S on Mac, Ctrl+Shift+S on Windows (change it at `chrome://extensions/shortcuts`).
- Light and dark mode follow your system. English and Vietnamese follow your Chrome language. Inter font is bundled.

| | |
|---|---|
| ![Dark mode](docs/screenshot-2.jpg) | ![Search](docs/screenshot-3.jpg) |

### Coming from Arc or Dia?

| Arc / Dia | Side3 in Chrome |
|---|---|
| Favorites | Links on the Bookmarks Bar |
| Pinned folders | Bookmarks Bar folders (Collections) |
| Today tabs | Open tabs |
| Spaces | Chrome profiles (one profile per Space) |

Tip: to put the side panel on the left like Arc, click the panel button next to the search box in Side3, or open `chrome://settings/appearance` and set **Side panel position** to **Left**.

## Install

- **Chrome Web Store**: [Add Side3 to Chrome](https://chromewebstore.google.com/detail/side3/cappnaklnoafgaohbocppplpjiflngao). Free, updates itself.
- **Download**: get the `side3-x.y.z.zip` file from the [latest release](https://github.com/thanhmam/side3/releases/latest) and unzip it, or clone this repo and use its `extension` folder. Then:
  1. Open `chrome://extensions` and turn on **Developer mode**.
  2. Click **Load unpacked** and pick the unzipped folder.
  3. Click the Side3 icon in the toolbar, or press ⌘⇧S / Ctrl+Shift+S.

Requires Chrome 116 or later (Side Panel API).

## Privacy

Side3 does not collect, send or sell any data. Everything stays in your browser. It uses these permissions:

| Permission | Why |
|---|---|
| `sidePanel` | Show the sidebar in Chrome's side panel |
| `tabs`, `tabGroups` | List, switch, reorder and close your tabs and groups |
| `bookmarks` | Show and edit Favorites and Collections |
| `favicon` | Show site icons |
| `storage` | Remember the selected Collection and open folders, your bookmark keywords and the sites you turned unread badges off for (synced with your Chrome account), how often you open bookmarks and the icon address each open tab shows (this device only), whether you have seen the two-bookmarks-bars note (this device only), and, while Chrome is open, which tabs have something new (memory only) |
| `history` (optional) | Only if you turn on history search, open the History screen, or tidy asleep bookmarks: read matching pages on this device |
| `sessions` (optional) | Only if you open Recently closed: list and restore tabs and windows Chrome remembers, including other signed-in devices |
| `readingList` (optional) | Only if you open Read later or choose Read later on a tab: read and change Chrome's reading list |

Full policy: [docs/privacy-policy.html](docs/privacy-policy.html).

## Project structure

```
extension/        the Chrome extension (Manifest V3, plain HTML/CSS/JS, no build step)
  manifest.json
  background.js   toolbar click and keyboard shortcut
  sidepanel.*     the sidebar UI
  query.js        search parsing, frecency and keywords (no Chrome APIs)
  _locales/       English and Vietnamese strings
  fonts/          Inter (SIL Open Font License)
docs/             screenshots, promo tile, privacy policy
design/           design system (DESIGN.md) and the design canvas source
plans/            implementation plans for 1.7–1.9
tests/            node --test
promo/            store screenshots (shots.js) and promo videos (render.js), built from the real CSS
```

## Tests

`node --test tests/query.test.js`

## Contributing

Issues and pull requests are welcome. To add a language, copy `extension/_locales/en/messages.json` into a new folder such as `_locales/fr/` and translate the `message` values.

## License

[MIT](LICENSE). The Inter font is under the [SIL Open Font License](extension/fonts/LICENSE-Inter.txt).
