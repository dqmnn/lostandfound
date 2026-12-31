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

About 60% `page`, 30% `card` and `ink`, 10% `accent`. The photos bring the rest.

| Token | Value | Use |
|---|---|---|
| `page` | `#f5f5f2` | Background |
| `card` | `#ffffff` | Cards, bars, sheets, text boxes; text on a solid accent |
| `ink` | `#1d1d1f` | Text |
| `soft` | `#62625f` | Secondary text |
| `accent` / `accent-deep` | `#1f5f4f` / `#174a3d` | The one strong colour: the main action, links, where you are |
| `accent-soft` | `#e3eeea` | Placeholders, the badge of something available, what the desk recorded |
| `accent-soft-deep` | `#d3e4de` | A soft green button under the pointer |
| `line` | `#e4e4e0` | Dividers |
| `wash` | `#ededea` | Hover, disabled, loading |
| `field` | `#85857f` | The edge of a text box, where `line` is too faint |
| `red` | `#b3261e` | Errors, rejections, the timing warning |

One light theme. No other colours; status is told by words, not by a colour per status.

## Type

Apple's own font on Apple devices, Inter variable (self-hosted, `@fontsource-variable/inter`) everywhere else.
- Page title 28px bold. Item name: 16px semibold on a card, 24px bold on its own page. Section heading 19px semibold.
- Body 16px, details 14px, nothing below 13px. Sentence case everywhere.
- The item's name is always stronger than its reference. A reference is a fact among the details; on desk and admin lists it is a quiet second line, because staff match it to the paper tag.

## Shape and motion

- Corners: 14px on cards (`lg`), 10px on buttons and text boxes (`md`), 4px on badges and counts (`sm`).
- Cards are white on the off-white page, with no border and no shadow. Shadow only on things that float.
- Icons from `lucide-react`, 24px, 2px stroke.
- Motion is short and says what happened: a sheet slides up, a button gives slightly under a press. None of it with reduced motion.

## Parts

- **ItemCard:** photo, badge, name, then place and date. The badge of a found item is the desk that holds it, and of a lost one its reward: every item in a list has the same status, so the status itself would say nothing.
- **ItemPhoto:** always 4:3, filled and cropped, to the edges of its card. Without a photo it shows the category's icon on `accent-soft`; an ID card shows a shield and "Photo kept private".
- **Badge:** a small rectangle of words, `accent` while something is available or needs the person, `neutral` otherwise.
- **Card**, **Facts** (term and value rows in a card), **DataList** (rows for every queue, ledger and history), **Bottom action bar**, **Sheet**, **Dialog** (only to confirm something that cannot be undone), **Field**, **Button** (solid, line, danger, text), **Timeline**, **EmptyState**.
- **The paper tag** that the desk prints is black on white and has its own plain layout.

## Never

**Pill shapes:** no fully rounded buttons, badges, tabs, filters, counts or search boxes. A corner is at most about a quarter of the height of what it is on. Only true circles are round, such as the dots of a timeline.

Emoji, gradients, glass effects, rows of identical icon cards, a colour for every status, big-number tiles as decoration, small labels above headings, all capitals, cards inside cards, a side stripe on a box.

## Words

- Say what happens next: "Take it to the Library Desk by Friday, 9:40", not "Status: reported".
- Buttons name the action: "Send claim", "Check in", "Hand over".
- Errors say what went wrong and what to do. Empty screens say what to do first.
- Every payment screen says "Demo payment, no real money".
- The app never says a claim looks false. It shows facts and staff decide.

## Every screen has

Loading, empty, error and long-text versions; visible keyboard focus; WCAG AA contrast; labels on all inputs; reduced motion respected; text that still fits when Swahili is longer.
