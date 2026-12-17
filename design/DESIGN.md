# Side3 design system — "Graphite + Indigo"

Cool grey ground, white cards, one indigo accent, Inter, thin stroke icons. Light and dark follow the system setting. The source of truth in code is the `:root` block at the top of [`extension/sidepanel.css`](../extension/sidepanel.css).

## Colors

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--bg` | `#F3F4F7` | `#131418` | Panel background |
| `--card` | `#FFFFFF` | `#1C1D22` | Cards, tiles, chips, popovers |
| `--line` | `#E4E6EC` | `#2A2C33` | Borders, dividers |
| `--ink` | `#17181C` | `#ECEDF1` | Main text |
| `--muted` | `#666B7A` | `#9A9EAD` | Labels, counts, domains, icons |
| `--hover` | `#ECEEF2` | `#24262E` | Hover rows, open folder head |
| `--hover-soft` | `#F6F7F9` | `#202228` | Hover on cards outside the tree |
| `--accent` | `#5B5BD6` | `#8B8BF0` | Selected chip, pinned state, primary button, drop markers, drag badge |
| `--accent-soft` | accent 10% | accent 18% | Selected chip, "on" icon button, selected rows (multi-select) |
| `--danger` | `#C9373C` | `#F2777B` | Delete, Unpin |
| `--badge` / `--badge-ink` | `#D93036` / `#FFF` | same | Unread count on a tile or tab row (1.10); white text 4.7:1 in both themes |
| `--tip` / `--tip-ink` | `#17181C` / `#FFF` | `#ECEDF1` / `#131418` | Tooltips, toasts |

## Type (Inter 400 / 500 / 600, bundled)

| Size / weight | Used for |
|---|---|
| 14 / 600 | Editor title |
| 13 / 600 | Tab group name |
| 13 / 400 | Tab, bookmark and folder names |
| 12 / 500 | Chips, buttons, menu items |
| 11 / 500 | Section labels, counts, domains |

## Radius and shadow

Radius: 6 (icon buttons) · 8 (rows, buttons, chips) · 10 (Favorite tiles, search) · 12 (cards, menu) · 14 (editor).
Shadow: only the active tab row (`0 1px 2px`) and popovers (`0 12px 32px`).

## Components

- **Buttons**: primary (accent fill), secondary (card + line), danger (danger-soft fill).
- **Icon buttons** 24–28 px: muted by default, accent on accent-soft when on (saved to Collection, pinned to Favorites).
- **Collection chip**: card + line; selected = accent-soft background, accent text.
- **Favorite tile**: 38 px tall, site icon; open: 1 px accent bottom edge; the tab you are on: accent border + ring (like a pinned tab).
- **Unread badge** (1.10): red pill (`--badge`, 16 px tall, 10/600, `99+` cap) on the top-right corner of a Favorite tile or pinned tab, cut out by a 2 px ring of `--bg`; inline before the buttons on a tab row. **New-activity dot**: 9 px accent dot in the same corner, Favorites and pinned tabs only.
- **Row**: default, active tab (card + line + shadow), hover (shows Edit and Delete), selected (accent-soft background, accent text).
- **Open folder**: its head keeps the `--hover` background with a 500-weight name, and a 1 px `--line` rule runs down its branch (13.5 px in).
- **Multi-select**: ⌘/Ctrl+click and Shift+click select rows in a Collection. Dragging them shows an accent "N items" pill; the right-click menu becomes Open N in background tabs / Delete N items.
- **Header button**: 30 px icon button next to search; accent on accent-soft while its popover is open. The popover (300 px, 12 radius, pop shadow) has numbered steps (18 px accent-soft circles), a primary button and a "Side3 is on the left" accent-soft chip.
- **App icon** ("Split Window"): a white browser window with an indigo panel docked left, 24 radius on a 96 grid; the Store PNG is 128 px with 16 px transparent padding, toolbar sizes fill the square.
- **Tab group card**: bordered card, 13/600 header with color square and count.
- **Right-click menu**: Open, Open in background tab, New folder, Rename, Move to…, Delete (danger, after a divider). Move to… opens the same folder picker as Save to…. On a multi-selection: Open N in background tabs, Move to…, Delete N items. A folder moves with its contents.
- **Drop markers**: 2 px accent line above or below; ring + accent-soft when dropping into a folder.
- **Toast**: dark pill at the bottom; Undo link after a delete.

## Design canvas

[`canvas/`](canvas) holds the source of the Claude design canvas (artboards as `.dc.html` files, layout in `canvas.json`): light, dark, edit dialog, right-click menu, drag and drop with Undo, multi-select, the move-to-the-left guide, and the design-system sheet (updated for 1.3.8). The labels in the canvas are in Vietnamese.
