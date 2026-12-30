# Progress

Progress page: https://claude.ai/artifact/McqdkawiVN7zkb5kKYF1si (private to the owner, updated by the lead after each stage)

## Handover

- **Last done:** stage 1, foundation, except the rest of its clean-up step. `setup`, `demo`, `check` and `npm start` were run on Windows.
- **Next:** finish the clean-up step, then stage 2.
- **Known problems:**
  - Auto mode blocked part of the clean-up, so it needs the owner's OK: remove the tracked `~$…docx` lock file, `git mv` the report and slides to `docs/coursework/`, and replace `backend/.gitignore` and `frontend/.gitignore` with a root `.gitignore`, plus a root `.gitattributes` (`* text=auto eol=lf`; `.docx` and `.pptx` binary).
  - The GitHub Actions workflow has not run yet, because nothing has been pushed.
- **For later stages:**
  - TypeScript is 6.0.3 in both apps: `typescript-eslint` does not run on 7.
  - API: routes go in `backend/src/routes/index.ts`; throw `AppError` for error codes, and a `ZodError` becomes `VALIDATION`. New variables go in `config/env.ts` and `.env.example`.
  - The seed goes in `backend/src/seed.ts`, which `demo` already calls. Tests call `useTestDatabase()` for a database per file.
  - Web: call the API with `api()` from `src/lib/api.ts`; text comes from `t` in `src/lib/i18n`. No design tokens yet.
  - The API listens on `127.0.0.1` unless `HOST` says otherwise, so deploying needs `HOST=0.0.0.0`.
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

- [ ] Clean-up: remove the Word lock file, Vite sample assets, `App.css`, template README, old Tailwind and PostCSS config; move the report and slides unchanged to `docs/coursework/`; root `.gitignore`, `.gitattributes`
- [x] Backend in TypeScript: `src/`, `app.ts` separate from `server.ts`, strict config, environment checked at start, `.env.example`
- [x] Frontend in TypeScript: strict config, Tailwind 4, TanStack Query, `fetch` wrapper; a single placeholder page. Delete all old pages and components
- [x] Remove replaced packages; check that TypeScript 7 works with the linter, else pin the newest version that does
- [x] Test setup: Vitest and Supertest with an in-memory replica set, Playwright using installed Edge
- [x] Root scripts `setup`, `demo`, `check` (parts run side by side); `npm start` still starts the backend
- [x] GitHub Actions running `check`

## 2. Backend core (Sonnet)

- [ ] `rules.ts` and `GET /meta`
- [ ] Models, reference counter, indexes
- [ ] Auth, roles, desk access, demo sign-in, error codes, rate limits, serializers
- [ ] Reports: found, lost, edit, withdraw, close
- [ ] Public feed with search, filters and paging
- [ ] Lifecycle service: check-in, claims, approve, reject, withdraw
- [ ] Tests, including two people approving at once and private fields never leaking

## 3. Backend services (Sonnet)

- [ ] Payment provider interface and demo provider; pay, refund, release
- [ ] Pickup code, lockout, reissue
- [ ] Waivers and walk-ins
- [ ] Disputes, moving desks, disposal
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
