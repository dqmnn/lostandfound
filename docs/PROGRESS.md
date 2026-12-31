# Progress

Progress page: https://claude.ai/artifact/McqdkawiVN7zkb5kKYF1si (private to the owner, updated by the lead after each stage)

## Handover

- **Last done:** stage 4, design base: tokens, the English dictionary, shared components, the frame, Browse and the item page.
- **Next:** stage 5, user side.
- **Known problems:**
  - The first three stage 2 commits each have one unused import, so lint and types fail on those commits alone. The later commits are fine.
  - The backend tests take about 40 seconds, most of it database work.
  - A real payment provider would need a route for its answers, and a refund for money that arrives after an approval ended.
  - The item page does not know that the signed-in person already claimed the item, so it still offers "This is mine" (the API would answer `ALREADY_CLAIMED`). Stage 5 can check `GET /me/claims`.
  - A banned person's token answers `BANNED`, which does not sign them out.
- **Built in stage 4** (all under `frontend/src`; look in the file before writing a new one):
  - **Routes** are in `routes.tsx`. Links already point to these, which show "Page not found" until built: `/items/:ref/claim`, `/report`, `/report/found` (also with `?lost=LF-0001`), `/report/lost`, `/mine`, `/desk`. Nothing links to sign-in yet.
  - **Text:** `t` from `lib/i18n`. Values and plurals are functions. `t.next[status](facts)` says what happens next, `t.errors` has every API code, and `errorMessage(error)` in `lib/errors.ts` picks one. Field messages for `VALIDATION` are still to write. A new language is a `Dictionary` added in `lib/i18n/index.ts`; `t` is chosen when the app loads.
  - **Formats** (`lib/format.ts`): `formatDay`, `formatRelativeDay`, `formatDayTime`, `formatHours`, `formatNumber`, `formatKes`, in campus time. `splitReward` is in `lib/money.ts`.
  - **API and session:** `api()` sends the token itself and signs out on `UNAUTHENTICATED`. `signIn(token)`, `signOut()`, `useToken()` in `lib/session.ts`; `useUser()`, `useMeta()`, `useItem()`, `useFeed()` in `lib/queries.ts`. Put the token in the key of any private query (all but `meta` and `feed` are dropped when the session changes). `usePhoto(id, isPrivate)` in `lib/photo.ts` gives an address to show; uploading still needs its own helper.
  - **Components:** `Button`, `ButtonLink` (`variant`: solid, line, danger, text; `inline`; `busy`), `IconButton`, `Field` (draws your input, select or textarea from the props it passes), `Checkbox`, `Sheet`, `Dialog` (only for what cannot be undone), `ActionBar`, `PageHeader` (`title`, `back`, `end`), `Tag`, `TagLarge`, `Stamp` (`fresh` after a change), `TagPicture`, `DataList`, `Timeline`, `EmptyState`, `ErrorState`, `Loading`, `Split`.
  - **Page rules:** one `h1`; call `useTitle()`. A page with an `ActionBar` loses the bottom navigation on phones: make it the last child of a column that fills the page (see `ItemPage.tsx`, which uses `contents` for this). Breakpoints are `mid` (600px), `wide` (900px) and `full` (1100px). Only the colours in `index.css` exist.
  - **Tests:** `test/app.tsx` renders the whole app on a made-up API (`fakeApi`, `renderApp`, sample `meta` and `item`). jsdom has a stand-in for `showModal`; check real focus behaviour in `e2e/`.
- **From Review A, for the screens:**
  - Someone who registers in demo mode has their email and phone hidden from admins (`null`), because anyone can be a demo admin. Their name still shows, so in demo mode the register form should ask people to use made-up details.
  - Desk claims also carry `claimantWorksHere`: the claimant works at that desk and could have read its notes. Show it as a fact, like the timing facts.
  - Visitors share the demo accounts and their data until the daily reset, so the demo student can reach the limit of 3 open claims. The message for `CLAIM_LIMIT` should help there.
- **API for the web app** (routes in `backend/src/routes/index.ts`, inputs in `schemas.ts`, answers in `serializers.ts`):
  - The first page of `GET /items` has `counts: {found, lost}`, whatever `type` asks for.
  - Items carry `view` (`public`, `owner`, `staff`, `admin`), `walkIn` and `photo` (an id or null). Staff and admins also get `privateMarks`, `reporter`, `disposable`. `GET /me/items` adds `earning: {status, amount}` for a finder, or null. An ID card's public `title` and `photo` are null.
  - Claim bodies: `{lostRef}` or `{lostReport}`, each with an optional `waiver: {reason: 'id_card'|'hardship', note?}`. Approve takes `{waiver?}`; a waived claim answers `paid` with amount 0.
  - `GET /me/claims` rows, and the answers of pay, withdraw, dispute: `{id, status, createdAt, lostRef, item, payment: {status, amount}|null, waiverRequest, waiver, dispute, rejectReason, rejectCode, paidAt, expiresAt}`. `rejectCode` is `returned_to_other` when the system rejected it.
  - `GET /claims/:id/pickup`: `{code, triesLeft, locked, disputed}`. `POST /desk/pickup {ref, code}`: `{ref, claimId, status}`.
  - `GET /desk/queue?view=incoming|claims|pickup|shelf|disposal` (admins may add `desk=`): items, each with `pickup: {claimId, claimant, paidAt, amount, uncollected, disputed, locked}` or null.
  - `GET /desk/items/:ref/claims`: the claim with `claimant`, `lostReport`, `reportedBeforeListing`, `editedAfterListing`, `claimantWorksHere`, `payment`, `uncollected`, `locked`, `dispute`, `waiverRequest`. Show the timing facts as facts, not as a judgement.
  - Check-in: `{privateMarks, photoId}`. Walk-in: a found report plus both. Move: `{desk}`. Refund, reject, dispute, dispose: `{reason}`. Resolve: `{resolution: 'refund'|'dismiss', note}`.
  - `GET /me/matches`: `{items: [{lost, matches: [item]}], nextCursor}`; a page can hold fewer rows than usual. `GET /me/notifications`: `{items: [{id, type, ref, claimId, read, createdAt}], nextCursor, unread}`; `POST .../read {ids?}` marks those, or all. Types are listed in `models/Notification.ts`.
  - Admin: `stats`, `ledger`, `disputes`, `users` (`PATCH {role?, desk?, banned?}`), `desks` (`{campus, name, place, hours: {days, open, close}}`), `audit`.
  - **Photos:** `POST /photos` with the image itself as the body (JPEG, PNG or WebP, 2 MB) answers `{id}`; send that as `photoId`. A public photo works as `<img src="/api/photos/:id">`. A private one needs the token: `fetch` it with the `Authorization` header, then show `URL.createObjectURL(blob)` and revoke it after. `api()` reads JSON only, so both need their own helpers.
  - **Error codes:** `VALIDATION` (with `fields`), `REWARD_TOO_LOW`, `UNAUTHENTICATED`, `BAD_CREDENTIALS`, `BANNED`, `FORBIDDEN`, `CONFLICT_OF_INTEREST`, `CANNOT_CLAIM_OWN`, `DEMO_ACCOUNT`, `OWN_ACCOUNT`, `NOT_FOUND`, `EMAIL_TAKEN`, `INVALID_STATE`, `ITEM_NOT_AVAILABLE`, `LOST_REPORT_UNAVAILABLE`, `CATEGORY_MISMATCH`, `ALREADY_CLAIMED`, `CLAIM_REJECTED`, `CLAIM_LIMIT`, `REPORT_EXPIRED`, `APPROVAL_EXPIRED`, `PAYMENT_FAILED`, `WAIVER_NOT_ALLOWED`, `WRONG_CODE` (`fields.triesLeft`), `CODE_LOCKED`, `DISPUTE_OPEN`, `CLAIMS_OPEN`, `TOO_EARLY`, `UNSUPPORTED_PHOTO`, `STORAGE_FULL`, `PAYLOAD_TOO_LARGE`, `RATE_LIMITED`, `INTERNAL`.
  - The demo data is made again each day (campus time), with new ids, so an old token answers `UNAUTHENTICATED`: sign the person out. The demo student has one claim to pay, one to collect, a reward coming and a match to claim.
- **For later stages:**
  - TypeScript is 6.0.3 in both apps: `typescript-eslint` does not run on 7.
  - API: routes go in `backend/src/routes/index.ts` with schemas in `routes/schemas.ts`; throw `AppError` for error codes, and a `ZodError` becomes `VALIDATION`. New variables go in `config/env.ts` and `.env.example`.
  - Tests call `useTestDatabase()` for a database per file, and `world()` for their own campus, desks and people.
  - Deploying needs `HOST=0.0.0.0`, a `JWT_SECRET`, and `TRUST_PROXY` set to the number of proxies (usually 1). Rate limit counts are kept in memory.
  - `check` includes the browser test, which needs Edge and uses ports 5100 and 5174. The backend has no build step: Node runs the `.ts` files.

## 0. Setup (Opus)

- [x] `rebuild` branch
- [x] Design skills, reviewed and trimmed
- [x] Packages for both apps, Edge for browser tests
- [x] Test database program
- [x] Handover files
- [x] Phone mock-ups
- [x] Owner approves the look

## 1. Foundation (Sonnet)

- [x] Clean-up: remove the Word lock file, Vite sample assets, `App.css`, template README, old Tailwind and PostCSS config; move the report and slides unchanged to `docs/coursework/`; root `.gitignore`, `.gitattributes`
- [x] Backend in TypeScript: `src/`, `app.ts` separate from `server.ts`, strict config, environment checked at start, `.env.example`
- [x] Frontend in TypeScript: strict config, Tailwind 4, TanStack Query, `fetch` wrapper; a single placeholder page. Delete all old pages and components
- [x] Remove replaced packages; check that TypeScript 7 works with the linter, else pin the newest version that does
- [x] Test setup: Vitest and Supertest with an in-memory replica set, Playwright using installed Edge
- [x] Root scripts `setup`, `demo`, `check` (parts run side by side); `npm start` still starts the backend
- [x] GitHub Actions running `check`

## 2. Backend core (Sonnet)

- [x] `rules.ts` and `GET /meta`
- [x] Models, reference counter, indexes
- [x] Auth, roles, desk access, demo sign-in, error codes, rate limits, serializers
- [x] Reports: found, lost, edit, withdraw, close
- [x] Public feed with search, filters and paging
- [x] Lifecycle service: check-in, claims, approve, reject, withdraw
- [x] Tests, including two people approving at once and private fields never leaking

## 3. Backend services (Sonnet)

- [x] Payment provider interface and demo provider; pay, refund, release
- [x] Pickup code, lockout, reissue
- [x] Waivers and walk-ins
- [x] Disputes, moving desks, disposal
- [x] Expiry job
- [x] Photos with permission checks
- [x] Matching, notifications, audit log
- [x] Admin routes: stats, ledger, users, desks
- [x] Full seed and daily demo reset
- [x] Tests for every row of the rules table

## Review A (Opus)

- [x] Security review of stages 1 to 3, fixes made
- [x] Every rule in `PRODUCT.md` has a test that fails when the rule is broken

## 4. Design base (Sonnet)

- [x] Tokens, font, base styles
- [x] Typed dictionary (English)
- [x] Shared components with every state
- [x] App frame and navigation, phone and wide
- [x] Browse: search, filters, campus switch, paging
- [x] Item page: tag, timeline, cost, "I found this"

## 5. User side (Sonnet)

- [x] Sign in, register, demo sign-in, return to where you were
- [x] Report lost and found, with photo; desk slip
- [x] Claim, with waiver request and lost report written in place
- [x] Payment, pickup code, dispute
- [x] My items, matches, notifications

## 6. Desk and admin (Sonnet)

- [ ] Desk queue and search box
- [ ] Check-in and walk-in
- [ ] Claim comparison: approve, waive, reject
- [ ] Hand over, refund, reissue, move
- [ ] Admin: ledger, disputes, users, desks, disposal, a few useful numbers

## Review B (Opus)

- [ ] Every screen at 360px against `DESIGN.md`, then 768 and 1280
- [ ] Code review of stages 4 to 6, fixes made

## 7. QR codes (Sonnet)

- [ ] Printable tag with a QR code that opens the item page
- [ ] Pickup QR that opens the desk hand-over with the code filled in; the code goes after `#` so servers never log it

## 8. Swahili (Sonnet)

- [ ] Full Swahili dictionary; missing lines fail the build
- [ ] Language switch, remembered; dates and amounts formatted
- [ ] Layout checked in Swahili at 360px

## 9. Finish (Sonnet, then Opus)

- [ ] Browser test of the whole flow with three accounts, plus a waiver and a walk-in
- [ ] Accessibility and keyboard check
- [ ] README: problem, screenshots, flow, decisions, limits, M-Pesa concept, what changed since the coursework
- [ ] Remove `docs/mockups/`
- [ ] Fresh clone follows the README to a working demo
- [ ] Final review (Opus)

## Owner

- [ ] Read the Swahili
- [ ] Try the demo
- [ ] Merge and deploy with a new, empty database
