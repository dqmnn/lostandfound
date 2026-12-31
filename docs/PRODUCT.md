# Product

## Problem

Found items on campus have no single trusted place to go. Owners cannot search for them, finders have no reason to hand them in, and nobody checks who collects them.

This is a portfolio demo. No real money moves, and the interface says so wherever an amount is paid.

## Roles

- **Visitor:** browse and search.
- **User:** report, claim, pay, collect. The same person can be a finder and an owner.
- **Staff:** assigned to one desk. Intake, claims, pickup and moves for that desk only.
- **Admin:** all desks, plus users, desks, disputes, ledger, disposal.

Nobody may check in, decide, waive or hand over an item they found or are claiming, whatever their role.

## Flow

1. A finder reports an item and picks a desk. It gets a reference such as `LF-0427`. It is **not public yet**.
2. Staff check it in: photo, private marks, tag with QR code. It becomes public. Staff can also log a **walk-in** for a finder with no account.
3. An owner claims it, linking a lost report or writing one inside the claim form.
4. Staff approve, approve with a waiver, or reject with a reason.
5. The owner pays into escrow (demo) and gets a 6-digit pickup code. A waived claim skips payment.
6. Staff enter the code at the desk. The item is returned and the money released.

## Rules

| Situation | Rule |
|---|---|
| Reward | Set by the owner on the lost report, at least the category minimum, whole KES |
| Minimums (KES) | Electronics 500, Light Electronics 200, Accessories 150, ID/Cards 100, Clothing 100, Books 100, Stationery 50, Other 50 |
| Split | Finder 80%, rounded down. Desk gets the rest |
| Finder has no account | Owner pays only the desk share (20%). Nothing is owed to a finder |
| Waiver | Claimant can ask, with a reason. Staff can waive for `id_card` or `hardship`; reason recorded. Amount becomes 0 and the finder is told. The report form warns finders this can happen |
| Claims | One per person per item, at most 3 open per person. A rejected person cannot claim that item again; a withdrawn or expired claim can be made again |
| Competing claims | All pending claims stay open. Approving one reserves the item and holds the others. No new claims while reserved. On return, held claims are rejected as "returned to someone else" |
| Timing signal | Staff see whether each lost report was created before or after the item was listed. This is the only warning the app computes; it never judges answers |
| Not handed in | Report expires after 48 hours |
| Approved, not paid | Approval expires after 48 hours; item listed again; held claims can be decided |
| Paid, not collected | Flagged to the desk after 14 days; staff can refund |
| Wrong item at the counter | Staff cancel: full refund, item listed again |
| Problem after paying | Owner opens a dispute before collecting. Pickup is blocked. An admin refunds in full or dismisses it (pickup continues) |
| Pickup code | 6 digits from a cryptographic source. Only the owner sees it. 5 wrong tries lock it; staff reissue |
| After collection | Final. The owner is told to check the item first |
| Unclaimed | After 90 days an admin can mark it for disposal |
| Moving desks | Staff or admin move an item to another desk while it is `at_desk`; recorded |
| ID cards | No public photo, no name in the title; the public title is generic |
| Contact details | A user's phone and email are never shown to another user. Staff see a claimant's name only; admins see contact details |
| Reporter changes mind | A finder can withdraw before hand-in. An owner can edit or close a lost report with no open claim |
| Deleting | Items are never deleted, only closed, so money and history stay traceable |

## Statuses

- **Found item:** `reported → at_desk → reserved → ready_for_pickup → returned`. Ends: `expired`, `withdrawn`, `disposed`. Back to `at_desk` when an approval expires or a payment is refunded.
- **Lost item:** `searching → matched → returned`. Ends: `closed`. Back to `searching` when its claim ends without a return.
- **Claim:** `pending → approved → paid → collected`. Ends: `rejected`, `withdrawn`, `expired`, `refunded`. Waived: `pending → paid`.
- **Transaction:** `awaiting_payment → escrowed → released`. Others: `disputed` (from and back to `escrowed`), `refunded`, `cancelled`.

Every change happens in `services/lifecycle.ts`, inside a database transaction, with the expected current status in the update filter, so two people acting at once cannot both win. Each writes an audit entry and any notifications.

## Data

`User`, `Campus`, `Desk` (campus, name, place, opening hours), `Item`, `Claim`, `Transaction`, `Photo` (stored in MongoDB; public or private), `Notification`, `AuditLog`, `Counter` (for references).

Campus locations belong to a campus. Categories and locations keep the coursework lists.

**Photos:** resized in the browser to 1600px (this also drops location data), JPEG/PNG/WebP checked by content, 2 MB maximum. Private photos only for that desk's staff and admins.

**Matching:** scores lost against found on category (required), place, date and shared title words. Suggests; never links by itself.

## API

JSON under `/api`. Bearer token. Errors: `{ "error": { "code": "CLAIM_LIMIT", "fields": {} } }`; the frontend translates codes. Lists: `{ items, nextCursor }`; the first page of `GET /items` adds `counts: { found, lost }`.

| Route | Who | Purpose |
|---|---|---|
| `GET /meta` | all | Categories, minimums, limits, campuses, locations, desks, demo flag |
| `POST /auth/register`, `/auth/login`, `/auth/demo`; `GET /auth/me` | all | `/auth/demo {role}` only in demo mode |
| `GET /items?type&campus&category&location&from&to&q&cursor` | all | Public feed: found `at_desk`, lost `searching` |
| `GET /items/:ref` | all | Public detail; more fields for owner, staff, admin |
| `POST /items/found`, `POST /items/lost`; `PATCH /items/:ref` | user | Report; edit own |
| `POST /items/:ref/withdraw`, `/items/:ref/close` | reporter | |
| `GET /me/items`, `/me/claims`, `/me/matches`, `/me/notifications`; `POST /me/notifications/read` | user | |
| `POST /items/:ref/claims`; `POST /claims/:id/withdraw` | user | |
| `POST /claims/:id/pay`; `GET /claims/:id/pickup`; `POST /claims/:id/dispute` | claimant | `pickup` returns the code |
| `POST /photos`, `GET /photos/:id` | user / by permission | |
| `GET /desk/queue`; `POST /desk/walk-ins`; `POST /desk/items/:ref/check-in`, `/move`; `GET /desk/items/:ref/claims` | staff | |
| `POST /desk/claims/:id/approve`, `/reject`, `/refund`, `/reissue-code` | staff | `approve` takes an optional waiver |
| `POST /desk/pickup` | staff | `{ ref, code }` |
| `GET /admin/stats`, `/ledger`, `/disputes`, `/users?q`, `/audit`; `POST /admin/disputes/:id/resolve`; `PATCH /admin/users/:id`; `GET, POST, PATCH /admin/desks`; `POST /admin/items/:ref/dispose` | admin | |

**Security:** rate limits on sign-in, claims and pickup; `helmet`; CORS allow-list from the environment; bcrypt; tokens expire after 7 days; a banned user's token stops working at once; an admin cannot change their own role.

## Demo mode

`DEMO_MODE=true` adds one-tap "Try as student / staff / admin", resets to seed data daily, and blocks changes to the shared demo accounts. The seed has every status represented and refuses to run on a database that already has data.

## Left out on purpose

Email verification and password reset (anyone can try the demo), real M-Pesa payments (explained in the README as a concept: STK push into escrow, B2C payout on release), SMS and email alerts, an installable app, chat between users.
