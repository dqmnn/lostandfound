# Progress

Progress page: https://claude.ai/artifact/McqdkawiVN7zkb5kKYF1si (private to the owner, updated by the lead after each stage)

## Handover

- **Last done:** every stage. The rebuild was merged and went live on 31 December 2026 (pull request 1). **The owner has not read the Swahili yet**, including the short lines added for the new look (`mine`, `report`, `slip`, `admin.desks`, `statusAt`), and of the waking-up notice (`waking`, pull request 2, live since the same day).
- **Next:** the owner's list at the end of this file.
- **Where it runs** (all free plans, in Frankfurt where there is a choice):
  - **Web app:** Vercel, from `frontend/`. A push to `main` replaces the live site, https://lostandfound-livid.vercel.app; other branches make previews. `VITE_API_URL` is read when it builds.
  - **API:** Render, service `lostandfound-api`, https://lostandfound-api-0zwb.onrender.com, from `backend/`. Render is not connected to GitHub, so a change to the API needs Manual Deploy there. It sleeps after about 15 minutes unused and then takes up to a minute to answer; `lib/waking.ts` and `WakingNotice` tell visitors so.
  - **Database:** MongoDB Atlas, project `lostandfound`, open only to Render's addresses. Demo mode is on, so its data is made again each day.
  - The coursework version's API (Render, service `lostandfound`) and database are separate. Its automatic deploys are off, so that the rebuild cannot reach them.
- **Focus and announcements:** `lib/focus.ts`; a control that its own action removes uses `useKeepFocus`. `e2e/a11y.spec.ts` runs axe over one page of each kind (two rules left out, said there why).
- **Languages:** `lib/i18n/en.ts` and `sw.ts`; add every new line to both (the build fails otherwise, and `sw.test.ts` catches lines left in English). The choice is in `localStorage` (`language`) and changing it reloads the page. `LanguageSwitch` is in the account sheet (visitors can open it too) and on the sign-in pages. The browser words dates and "2 hours ago". Browser tests run in `en-GB`.
- **QR codes:** `QrCode` draws one (`uqr`). The pickup code follows `#`, and `lib/scan.ts` takes it out of the address before the router starts; it is kept in memory only and dropped when the session changes, so signed-out staff scan again. `e2e/qr.spec.ts` decodes both codes and looks for the code in every address.
- **Known problems:**
  - Native date and time boxes follow the browser's own language, not the app's choice. Desk names, campus names and what people typed stay in English. Changing language forgets a scanned pickup code, so it is scanned again.
  - Printing and scanning were not tried with a real printer or phone camera. A phone cannot open the codes of a local demo, which is bound to `127.0.0.1`.
  - The page removes a scanned code from its own history entry, but a browser's list of visited pages may still keep the address as it was scanned.
  - The first three stage 2 commits each have one unused import, so lint and types fail on those commits alone. The later commits are fine.
  - `check` takes about 95 seconds: type-aware lint, the backend tests and the browser tests while everything runs at once.
  - No screen reader was used. At 200% text the placeholder in the search box is cut off (the box keeps its label).
  - On a clean computer `npm run setup` puts the database program in `backend/node_modules/.cache` (GitHub Actions is told to use the user folder, so that it can be cached). npm 11 also warns that this package's install script is not in `allowScripts`; if a later npm skips it, the first run downloads the program instead.
  - A real payment provider would need a route for its answers, and a refund for money that arrives after an approval ended. The claim page assumes a payment is settled when `pay` answers.
  - If a sign-in ends while a form is half written (the demo's daily reset), what was typed is lost.
  - A finder's found report cannot be edited on screen, only withdrawn (the API allows editing until hand-in).
  - Desk and admin pages were tried in one browser with the mouse and keyboard, not on a real phone.
  - The app cannot say why a reference is unknown to a desk (another desk's unlisted item looks like no item), on purpose.
  - The desk search takes references only: not a claimant's name, nor a pickup code (the API has no such lookup).
  - Photos were tried only with generated pictures in Edge, not with a phone camera. A format the browser cannot open (such as HEIC in some browsers) gets the "not a JPEG, PNG or WebP" message.
- **Built in stages 4 to 6** (all under `frontend/src`; look in the file before writing a new one):
  - **Routes** are in `routes.tsx`. Pages that need an account are children of `RequireUser`; desk and admin pages also of `RequireRole`. `/desk/items/:ref` and `/desk/walk-in` open inside `DeskPage`, beside the list from 900px. The list's view and an admin's desk are in the address (`?view=&desk=`).
  - **Text:** `t` from `lib/i18n`. Values and plurals are functions. `t.next[status](facts)` says what happens next, `t.errors` has every API code, `errorMessage(error)` in `lib/errors.ts` picks one, and `t.fields` says what is wrong with a box. A new language is a `Dictionary` added in `lib/i18n/index.ts`, with its locale in `lib/format.ts`.
  - **Formats** (`lib/format.ts`): `formatDay`, `formatRelativeDay`, `formatDayTime`, `formatHours`, `formatNumber`, `formatKes`, `campusToday`, in campus time. `splitReward` is in `lib/money.ts`.
  - **API and session:** `api()` sends the token (a `Blob` body is sent as it is, for photos) and ends the session on `UNAUTHENTICATED` or `BANNED` (the frame then shows the blocked screen). `allPages()` reads a whole list. `lib/session.ts`: `signIn`, `signOut`, `useToken`, `useEnded`. `lib/queries.ts`: `useUser`, `useMeta`, `useItem`, `useFeed`, `useMyClaims`, `useMyItems`, `useMyMatches`, `useNotices`, `useUnread`, `useRefresh` (ask for everything again after a change), `useDeskClaims`, `useStats`, `usePaged` with `PagedList` ("Show more"). Put the token in the key of any private query (all but `meta` and `feed` are dropped when the session changes).
  - **Forms** (`lib/form.ts`): `useForm()` checks the boxes (`noValidate`, native attributes, every control needs a `name`), shows `VALIDATION` fields, moves to the first problem and sends once; `FieldError` marks one box; `useAction()` is the same guard without a form; `textOf`. `FormError` shows what failed. `lib/unsaved.ts` with `LeaveDialog` warns before typed text is lost.
  - **Photos:** `usePhoto(id, isPrivate)` in `lib/photo.ts` shows one; `usePhotoUpload()` in `lib/photoUpload.ts` with `PhotoField` shrinks, previews and uploads one.
  - **Components:** `Button`, `ButtonLink` (`variant`: solid, line, danger, text; `inline`; `busy`), `IconButton`, `Field`, `Checkbox`, `Sheet`, `Dialog`, `ConfirmAction` (a button that asks first, then refreshes), `ActionBar`, `PageHeader` (the graphite band: `title`, `back`, `end`, `width` as the page below, `under`, `search`, tabs as children, `pane` beside a list), `RowPhoto`, `RowLink` (the link at the end of a row; `plain` is a chevron), `MetaGate` (header, then content once `/meta` is here), `ItemCard`, `ItemPhoto` (4:3, with the placeholders), `Card`, `Facts` (`stacked` for long terms), `BackButton` (`floating` over a photo), `DataList`, `Timeline`, `EmptyState`, `ErrorState`, `Loading`, `Split`, `CategorySelect`, `LostFields`, `AccountButton`, `NoticeLink`.
  - **Page rules:** one `h1`; call `useTitle()`. A page with an `ActionBar` loses the bottom navigation on phones: make it the last child of a column that fills the page (see `ClaimPage.tsx`). Breakpoints are `mid` (600px), `wide` (900px) and `full` (1100px). Only the colours in `index.css` exist; inside `.band` they turn round to light on graphite, and `.paper` and dialogs turn them back.
  - **Desk and admin:** `lib/desk.ts` (typed references, the words on a queue row, `steady` so a refreshed list does not move). `ConfirmAction` takes `onOvertaken` for when someone else got there first, `ReasonAction` is one that needs a few words, `DeskNotice` says what happened. Also `QueueList`, `DeskRecord`, `ClaimCompare`, `ClaimDecision`, `HandOver`, `ItemActions`, `CheckInForm`, `IntakeFields`, `FoundFields`, `AdminFrame`.
  - **Notifications:** `lib/notices.ts` says where each type leads, by role.
  - **Tests:** `test/app.tsx` renders the whole app on a made-up API (`fakeApi`, `renderApp`, sample `meta` and `item`). jsdom has a stand-in for `showModal`. Tests of plain functions start with `// @vitest-environment node`. Browser tests in `e2e/` share one demo and run against the built app; they must not change the demo accounts' data (register new people; `pages.ts` signs in and checks every width). The API allows 10 registrations an hour, and one run uses 5.
- **API for the web app** (routes in `backend/src/routes/index.ts`, inputs in `schemas.ts`, answers in `serializers.ts`):
  - The first page of `GET /items` has `counts: {found, lost}`, whatever `type` asks for.
  - Items carry `view` (`public`, `owner`, `staff`, `admin`), `walkIn` and `photo` (an id or null). Staff and admins also get `privateMarks`, `reporter`, `disposable`. `GET /me/items` adds `earning: {status, amount}` for a finder, or null. An ID card's public `title` and `photo` are null.
  - Claim bodies: `{lostRef}` or `{lostReport}`, each with an optional `waiver: {reason: 'id_card'|'hardship', note?}`. Approve takes `{waiver?}`; a waived claim answers `paid` with amount 0.
  - `GET /me/claims` rows, and the answers of pay, withdraw, dispute: `{id, status, createdAt, lostRef, item, payment: {status, amount}|null, waiverRequest, waiver, dispute, rejectReason, rejectCode, paidAt, expiresAt}`. `rejectCode` is `returned_to_other` when the system rejected it.
  - `GET /claims/:id/pickup`: `{code, triesLeft, locked, disputed}`. `POST /desk/pickup {ref, code}`: `{ref, claimId, status}`.
  - `GET /desk/queue?view=incoming|claims|pickup|shelf|disposal` (admins may add `desk=`): items, each with `pickup: {claimId, claimant, paidAt, amount, uncollected, disputed, locked}` or null and `claims: {count, oldestAt, waiverAsked}` (pending ones) or null.
  - `GET /desk/items/:ref/claims`: the claim with `claimant`, `lostReport`, `reportedBeforeListing`, `editedAfterListing`, `claimantWorksHere`, `expiresAt`, `payment`, `uncollected`, `locked`, `dispute`, `waiverRequest`. Show the timing facts as facts, not as a judgement.
  - Check-in: `{privateMarks, photoId}`. Walk-in: a found report plus both. Move: `{desk}`. Refund, reject, dispute, dispose: `{reason}`. Resolve: `{resolution: 'refund'|'dismiss', note}`.
  - `GET /me/matches`: `{items: [{lost, matches: [item]}], nextCursor}`; a page can hold fewer rows than usual. `GET /me/notifications`: `{items: [{id, type, ref, claimId, read, createdAt}], nextCursor, unread}`; `POST .../read {ids?}` marks those, or all. Types are listed in `models/Notification.ts`.
  - Admin: `stats`, `ledger`, `disputes`, `users?q` (name, or email unless hidden; `PATCH {role?, desk?, banned?}`), `desks` (`{campus, name, place, hours: {days, open, close}}`), `audit`.
  - **Photos:** `POST /photos` with the image itself as the body (JPEG, PNG or WebP, 2 MB) answers `{id}`; send that as `photoId`. A public photo works as `<img src="/api/photos/:id">`. A private one needs the token: `fetch` it with the `Authorization` header, then show `URL.createObjectURL(blob)` and revoke it after. `api()` reads JSON only, so both need their own helpers.
  - **Error codes:** `VALIDATION` (with `fields`), `REWARD_TOO_LOW`, `UNAUTHENTICATED`, `BAD_CREDENTIALS`, `BANNED`, `FORBIDDEN`, `CONFLICT_OF_INTEREST`, `CANNOT_CLAIM_OWN`, `DEMO_ACCOUNT`, `OWN_ACCOUNT`, `NOT_FOUND`, `EMAIL_TAKEN`, `INVALID_STATE`, `ITEM_NOT_AVAILABLE`, `LOST_REPORT_UNAVAILABLE`, `CATEGORY_MISMATCH`, `ALREADY_CLAIMED`, `CLAIM_REJECTED`, `CLAIM_LIMIT`, `REPORT_EXPIRED`, `APPROVAL_EXPIRED`, `PAYMENT_FAILED`, `WAIVER_NOT_ALLOWED`, `WRONG_CODE` (`fields.triesLeft`), `CODE_LOCKED`, `DISPUTE_OPEN`, `CLAIMS_OPEN`, `TOO_EARLY`, `UNSUPPORTED_PHOTO`, `STORAGE_FULL`, `PAYLOAD_TOO_LARGE`, `RATE_LIMITED`, `INTERNAL`.
  - The demo data is made again each day (campus time), with new ids, so an old token answers `UNAUTHENTICATED`: sign the person out. The demo student has one claim to pay, one to collect, a reward coming and a match to claim.
- **For later stages:**
  - TypeScript is 6.0.3 in both apps: `typescript-eslint` does not run on 7.
  - API: routes go in `backend/src/routes/index.ts` with schemas in `routes/schemas.ts`; throw `AppError` for error codes, and a `ZodError` becomes `VALIDATION`. New variables go in `config/env.ts` and `.env.example`.
  - Tests call `useTestDatabase()` for a database per file, and `world()` for their own campus, desks and people.
  - Deploying needs `HOST=0.0.0.0`, a `JWT_SECRET`, and `TRUST_PROXY` set to the number of proxies (3 on Render, checked against the address in the rate limit headers). Rate limit counts are kept in memory.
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

- [x] Desk queue and search box
- [x] Check-in and walk-in
- [x] Claim comparison: approve, waive, reject
- [x] Hand over, refund, reissue, move
- [x] Admin: ledger, disputes, users, desks, disposal, a few useful numbers

## Review B (Opus)

- [x] Every screen at 360px against `DESIGN.md`, then 768 and 1280
- [x] Code review of stages 4 to 6, fixes made

## 7. QR codes (Sonnet)

- [x] Printable tag with a QR code that opens the item page
- [x] Pickup QR that opens the desk hand-over with the code filled in; the code goes after `#` so servers never log it

## 8. Swahili (Sonnet)

- [x] Full Swahili dictionary; missing lines fail the build
- [x] Language switch, remembered; dates and amounts formatted
- [x] Layout checked in Swahili at 360px

## 9. Finish (Sonnet, then Opus)

- [x] Browser test of the whole flow with three accounts, plus a waiver and a walk-in
- [x] Accessibility and keyboard check
- [x] README: problem, screenshots, flow, decisions, limits, M-Pesa concept, what changed since the coursework
- [x] Remove `docs/mockups/`
- [x] Fresh clone follows the README to a working demo
- [x] Final review (Opus)

## 10. New look: Browse and the item page (Opus)

- [x] `DESIGN.md` rewritten: photos lead, calm colours, no pill shapes
- [x] Tokens, fonts and shared components
- [x] Browse: calmer header, new cards; language and sign-in in the account sheet
- [x] Item page
- [x] Changed at the owner's wish: graphite in place of evergreen, a new font, soft shades, no labels in boxes
- [x] Real photos for the demo, with their sources in `docs/photo-credits.md`
- [x] Owner has seen the real screens and agrees

## 11. New look: every other screen (Sonnet)

- [x] Shared parts: graphite head on every page, rows in cards, row photo (lead)
- [x] Reports, claim form, check-in and walk-in: photo first, boxes in cards
- [x] My items, claim, payment, pickup code, notifications, sign in
- [x] Desk
- [x] Admin

## 12. New look: review (Opus)

- [x] Every screen at 360, 390, 768 and 1280, in both languages
- [x] Screenshots, README, handover note
- [x] Owner has seen every screen and agrees

## Owner

- [ ] Read the Swahili
- [x] Try the demo
- [x] Merge and deploy with a new, empty database
