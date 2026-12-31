# Design

**Idea:** the photo and the name of the thing lead; everything else is quiet. It should feel calm and premium, like a well made phone app, and never plain or loud.

The app is the visual reference. The values below are the tokens in `frontend/src/index.css`; change both together.

## Phone first

- Design and build at 360px, then check 390, 768 and 1280.
- Bottom navigation: Browse, Report, My items, and Desk for staff (Admin is reached from Desk). From 900px it becomes a top bar.
- Touch targets at least 44px, inputs 16px or larger. The main action sits at the bottom, in reach of a thumb.
- One thing asks for attention first on each screen. On Browse that is the search box; campus, filters and language stay small or out of sight.
- Filters open in a bottom sheet. Photo inputs offer the camera.
- Tables become stacked rows. Nothing scrolls sideways.
- Wider screens add columns, not features: browse grid 2, 3, then 4; item page puts the photo left and the rest right; desk shows queue and detail side by side.

## Colour

About 60% `page`, 30% `card`, 10% graphite. The photos bring the colour.

| Token | Value | Use |
|---|---|---|
| `page` | `#f0f1f5` | Background, a cool pale grey |
| `card` | `#ffffff` | Cards, bars, sheets, text boxes; text on graphite |
| `ink` | `#1a1c1f` | Text |
| `soft` | `#595d65` | Secondary text |
| `accent` / `accent-deep` | `#2a2d33` / `#17191c` | Graphite, the one strong colour: the band, the main action, links, where you are |
| `accent-soft` / `accent-soft-deep` | `#e1e4ea` / `#d3d7df` | Second buttons (and under the pointer), what the desk recorded |
| `shade-steel`, `-lilac`, `-clay`, `-mist`, `-rose`, `-blue`, `-straw` | see `index.css` | In place of a photo, one for each kind of thing. Nowhere else |
| `line` | `#e1e3e8` | Dividers |
| `wash` | `#e4e6ec` | Hover, disabled, loading |
| `field` | `#7d818a` | The edge of a text box, where `line` is too faint |
| `red` | `#b3261e` | Errors, rejections, the timing warning |

**The band** is graphite from edge to edge of the window: the top bar on a wide screen, and the head of every page (`PageHeader`): Back, title, and on some pages a search box and tabs. Inside `.band` the tokens turn round, so parts are light on dark without knowing it; `.paper` and dialogs turn them back.

One light theme. No other colours; status is told by words, not by a colour per status.

## Type

Schibsted Grotesk variable, self-hosted (`@fontsource-variable/schibsted-grotesk`), on every device.
- Page title 32px bold (24px beside a Back button). Item name: 16px semibold in a list, 28px bold on its own page. Section heading 19px semibold.
- Body 16px, details 14px, nothing below 13px. Sentence case everywhere.
- The item's name is always stronger than its reference. A reference is a fact among the details; on desk and admin lists it is a quiet second line, because staff match it to the paper tag.

## Shape and motion

- Corners: 14px on cards and photos (`lg`), 10px on buttons and text boxes (`md`), 4px on counts (`sm`).
- Cards are white, with no border. `shadow-card`, soft and wide, lifts cards and photos off the page; `shadow-float` is for what lies over other things.
- Icons from `lucide-react`, 24px, 2px stroke.
- Motion is short and says what happened: a sheet slides up, a button gives slightly under a press. None of it with reduced motion.

## Parts

- **ItemCard:** the photo, with the words beneath it on the page and no box around them: name, then place and day in one line ("Sports Complex, 29 Dec"), then for a lost item its reward in bold. One place only: which desk holds it is on the item's page.
- **ItemPhoto:** always 4:3, filled and cropped. Without a photo it shows the category's icon on its shade; an ID card shows a shield and "Photo kept private".
- **Status** is a sentence under the item's name ("Ready to claim at the Library Desk"), never words in a coloured box.
- **DataList:** the rows of every queue, ledger and history, in one white card with hairlines between: `RowPhoto`, the item's name, its reference quietly beneath where staff need it, what is going on, and one action (`RowLink`): a word where it does something, a chevron where it only opens the row.
- **Forms:** the photo first, then the boxes in cards by subject, such as "The item", "Where and when" and "Private details". Labels stay above the boxes.
- **Card**, **Facts** (term and value rows in a card), **Bottom action bar**, **Sheet**, **Dialog** (only to confirm something that cannot be undone), **Field**, **Button** (solid, line, danger, text), **Timeline**, **EmptyState**.
- **WakingNotice:** below the head of any page once the API has kept someone waiting for four seconds: what is going on, how long it takes, and a thin moving bar, since nobody knows how far it is. It goes by itself.
- **The paper tag** that the desk prints is black on white and has its own plain layout.

## Never

**Pill shapes:** no fully rounded buttons, tabs, filters, counts or search boxes. A corner is at most about a quarter of the height of what it is on. Only true circles are round, such as the dots of a timeline.

Emoji, gradients, glass effects, rows of identical icon cards, a colour for every status, big-number tiles as decoration, small labels above headings, all capitals, cards inside cards, a side stripe on a box.

## Words

- Say what happens next: "Take it to the Library Desk by Friday, 9:40", not "Status: reported".
- Buttons name the action: "Send claim", "Check in", "Hand over".
- Errors say what went wrong and what to do. Empty screens say what to do first.
- Every payment screen says "Demo payment, no real money".
- The app never says a claim looks false. It shows facts and staff decide.

## Every screen has

Loading, empty, error and long-text versions; visible keyboard focus; WCAG AA contrast; labels on all inputs; reduced motion respected; text that still fits when Swahili is longer.
