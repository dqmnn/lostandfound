# Design

**Idea:** a lost property desk. The one memorable thing is the **paper tag**: manila, clipped corners, punched hole, big reference, ink stamp. Everything around it is as plain and quick as a good public service.

The app is the visual reference. The values below are the tokens in `frontend/src/index.css`; change both together.

## Phone first

- Design and build at 360px, then check 390, 768 and 1280.
- Bottom navigation: Browse, Report, My items, and Desk for staff (Admin is reached from Desk). From 900px it becomes a top bar.
- Touch targets at least 44px, inputs 16px or larger. The main action sits at the bottom, in reach of a thumb.
- Filters open in a bottom sheet. Photo inputs offer the camera.
- Tables become stacked rows. Nothing scrolls sideways.
- Wider screens add columns, not features: browse grid 2, 3, then 5; item page puts the tag left and actions right; desk shows queue and detail side by side.

## Colour

| Token | Value | Use |
|---|---|---|
| `page` | `#ffffff` | Background |
| `ink` | `#131c33` | Text, strong borders |
| `soft` | `#56607a` | Secondary text |
| `line` | `#d5dae6` | Dividers |
| `wash` | `#f2f4f9` | Hover, disabled, loading |
| `stamp` / `stamp-deep` | `#1d3fb0` / `#152f86` | The one strong colour: actions, links, stamps |
| `manila` / `manila-edge` / `manila-ink` | `#ecd09a` / `#c9a563` / `#5a4218` | Tags, and what the desk recorded. Nothing else |
| `red` | `#b3261e` | Errors, rejections, the timing warning |
| `field` | `#7c87a3` | The edge of a text box, where `line` is too faint |

One light theme. No other colours; status is told by words, not by a colour per status.

## Type

Archivo variable, self-hosted (`@fontsource-variable/archivo`, with the width axis).
- References, page titles, codes: width 66 to 76%, weight 700 to 800.
- Everything else: normal width, 400 to 700. Body 16px, small 14px, nothing below 13px.
- Tabular numbers. Sentence case everywhere.

## Parts

- **Tag** (small, large): `clip-path` corners, hole, photo, reference, title, place and date. The large one hangs from a blue string and carries facts as ruled form lines.
- **Stamp:** bordered, condensed, turned about 7 degrees. Only on the large tag. It may press in once (150ms) when a status has just changed.
- **DataList:** ruled rows for every queue, ledger and history: reference, title and detail, one action.
- **Bottom action bar**, **Sheet**, **Dialog** (only to confirm something that cannot be undone), **Field**, **Button** (solid, line, danger), **Timeline**, **EmptyState**.
- Corners 6px or less. Shadow only on things that float. Icons from `lucide-react`, 24px, 2px stroke.
- **ID cards** show a drawn card with "Photo kept private".

## Never

Emoji, gradients, glass effects, rows of identical icon cards, a coloured pill for every status, big-number tiles as decoration, small labels above headings, all capitals, cards inside cards, a side stripe on a box.

## Words

- Say what happens next: "Take it to the Library Desk by Friday, 9:40", not "Status: reported".
- Buttons name the action: "Send claim", "Check in", "Hand over".
- Errors say what went wrong and what to do. Empty screens say what to do first.
- Every payment screen says "Demo payment, no real money".
- The app never says a claim looks false. It shows facts and staff decide.

## Every screen has

Loading, empty, error and long-text versions; visible keyboard focus; WCAG AA contrast; labels on all inputs; reduced motion respected; text that still fits when Swahili is longer.
