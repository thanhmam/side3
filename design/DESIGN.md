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
| `--hover` | `#ECEEF2` | `#24262E` | Hover rows |
| `--accent` | `#5B5BD6` | `#8B8BF0` | Selected chip, pinned state, primary button, drop markers |
| `--accent-soft` | accent 10% | accent 18% | Selected chip and "on" icon button background |
| `--danger` | `#C9373C` | `#F2777B` | Delete, Unpin |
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
- **Favorite tile**: 46 px tall, site icon, a small accent dot when the site is open.
- **Row**: default, active tab (card + line + shadow), hover (shows Edit and Delete).
- **Tab group card**: bordered card, 13/600 header with color square and count.
- **Right-click menu**: Open, Open in background tab, New folder, Rename, Delete (danger, after a divider).
- **Drop markers**: 2 px accent line above or below; ring + accent-soft when dropping into a folder.
- **Toast**: dark pill at the bottom; Undo link after a delete.

## Design canvas

[`canvas/`](canvas) holds the source of the Claude design canvas (artboards as `.dc.html` files, layout in `canvas.json`): light, dark, edit dialog, right-click menu, drag and drop with Undo, and the design-system sheet. The labels in the canvas are in Vietnamese.
