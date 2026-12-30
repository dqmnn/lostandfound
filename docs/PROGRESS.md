# Progress

Progress page: https://claude.ai/artifact/McqdkawiVN7zkb5kKYF1si (private to the owner, updated by the lead after each stage)

## Handover

- **Last done:** stage 2, backend core. `npm run check` passes; the demo was run and sign-in, report, check-in, claim and approve were made as real requests.
- **Next:** stage 3, backend services.
- **Known problems:**
  - The first three stage 2 commits each have one unused import, so lint and types fail on those commits alone. The later commits are fine.
- **For stage 3:**
  - Status changes go in `services/lifecycle.ts`: use `transaction()`, `expectMoved()`, `audit()` and `notify()`. Status lists are in `models/statuses.ts`.
  - The limit on open claims is the `slot` index on `Claim`: a claim that leaves `pending`/`approved`/`paid` frees its place by itself. Claim creation writes the user and the item so that races conflict.
  - Not built yet: the waiver request on a claim and the waiver on approve; rejecting held claims on return (staff can already reject a held claim by hand); a pickup view in `GET /desk/queue`; `rateLimits.pickup` is defined but unused; new notification types go in `models/Notification.ts`.
  - Expiry: reports and approvals carry `expiresAt`. Check-in already refuses an expired report.
  - Walk-ins: `reporter: null`; `splitReward` already charges the desk share only.
  - Demo accounts have `demo: true`. Routes that change users must refuse to change them.
  - Who sees what is decided by `services/access.ts` (use it for private photos) and `serializers.ts`.
  - An ID card's public `title` is `null`; the web app supplies the words.
  - Moving an item across campuses: decide whether `item.campus` (where it was found, used by the feed filter) changes.
  - Desk screens: each claim from `GET /desk/items/:ref/claims` carries two timing facts, `reportedBeforeListing` and `editedAfterListing`. Show both as facts, not as a judgement.
- **For later stages:**
  - TypeScript is 6.0.3 in both apps: `typescript-eslint` does not run on 7.
  - API: routes go in `backend/src/routes/index.ts` with schemas in `routes/schemas.ts`; throw `AppError` for error codes, and a `ZodError` becomes `VALIDATION`. New variables go in `config/env.ts` and `.env.example`.
  - Tests call `useTestDatabase()` for a database per file, and `world()` for their own campus, desks and people.
  - Web: call the API with `api()` from `src/lib/api.ts`; text comes from `t` in `src/lib/i18n`. No design tokens yet.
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
- [ ] Expiry job
- [ ] Photos with permission checks
- [ ] Matching, notifications, audit log
- [ ] Admin routes: stats, ledger, users, desks
- [ ] Full seed and daily demo reset
- [ ] Tests for every row of the rules table

## Review A (Opus)

- [ ] Security review of stages 1 to 3, fixes made
- [ ] Every rule in `PRODUCT.md` has a test that fails when the rule is broken

## 4. Design base (Sonnet)

- [ ] Tokens, font, base styles
- [ ] Typed dictionary (English)
- [ ] Shared components with every state
- [ ] App frame and navigation, phone and wide
- [ ] Browse: search, filters, campus switch, paging
- [ ] Item page: tag, timeline, cost, "I found this"

## 5. User side (Sonnet)

- [ ] Sign in, register, demo sign-in, return to where you were
- [ ] Report lost and found, with photo; desk slip
- [ ] Claim, with waiver request and lost report written in place
- [ ] Payment, pickup code, dispute
- [ ] My items, matches, notifications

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
