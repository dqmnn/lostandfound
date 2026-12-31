# Smart Campus Lost & Found

Things found on a campus have no single trusted place to go. Owners cannot search for them, finders have little reason to hand them in, and nobody checks who collects them. This web app puts a campus desk in the middle: the desk records each item, staff check each claim, and the item is collected with a code.

It is a portfolio demo, rebuilt from a university coursework project. **All payments are pretend. No money moves.**

**Try it:** https://lostandfound-livid.vercel.app. Sign in with one tap as a student, desk staff or an admin. It runs on free hosting, so the first visit after a quiet spell can take a minute, and the demo data starts again each day.

## Screenshots

The demo's own made-up data, at phone size.

| Browse | An item |
|---|---|
| <img src="docs/screenshots/browse.webp" width="270" alt="Browse, with the campus, search and the Found and Lost tabs on a dark band above a grid of photos, each with the item's name, place and date. An ID card shows 'Photo kept private'."> | <img src="docs/screenshots/item.webp" width="270" alt="One found item: a large photo of a laptop charger, its name, 'Ready to claim at the Library Desk', the details with the desk's opening hours, and a button 'This is mine'."> |

| Staff compare claims | The owner collects |
|---|---|
| <img src="docs/screenshots/compare.webp" width="270" alt="Two claims for one charger, side by side beneath what the desk recorded about its marks. One claimant reported the loss after the item was listed, which is shown in red. Approve and Reject buttons are at the bottom."> | <img src="docs/screenshots/pickup.webp" width="270" alt="The pickup screen: the item, a six-digit code in large figures and a QR code on a white card, with a note that the money is held and that this is a demo payment."> |

## From lost to collected

```mermaid
flowchart TD
    A[Finder reports an item and picks a desk] --> B[Staff check it in: photo, private marks, tag]
    W[Staff log a walk-in for a finder with no account] --> C
    B --> C[The item is listed]
    C --> D[Owner claims it with a lost report]
    D --> E{Staff decide}
    E -- reject, with a reason --> C
    E -- approve --> F[Owner pays into escrow, demo]
    E -- approve without payment --> G[Owner has a 6-digit pickup code]
    F --> G
    G --> H[Staff enter the code at the desk]
    H --> I[Item returned, money shared out]
```

A found item is not public until the desk has it. The rules for every other case (competing claims, expiry, refunds, disputes, disposal) are in [docs/PRODUCT.md](docs/PRODUCT.md), along with the roles and the API.

The app is in English and Swahili, and is designed for a phone first.

## Run it

You need:

- **Node.js 24 or later**, which includes npm. The backend runs its TypeScript directly on Node.
- **An internet connection for setup.** It downloads the npm packages and, for the temporary database, a MongoDB 7.0 server program, which can take a few minutes. The program is kept in `backend/node_modules/.cache`; one already in `.cache/mongodb-binaries` in your user folder is used instead.
- **Free ports** 5000 (API) and 5173 (web).
- **Microsoft Edge**, only for `npm run check`: the browser tests drive the installed Edge and download no browser.

It is developed and tested on Windows.

```
git clone <this repository>
cd <its folder>
npm run setup
npm run demo
```

When the terminal shows the web address, open <http://127.0.0.1:5173>. Choose **Sign in**, then **Try as a student**, **Try as desk staff** or **Try as an admin**. Ctrl+C stops everything.

The demo needs no `.env` file and no database of yours. It starts its own on `127.0.0.1`, fills it with made-up data and throws it away when you stop. If a port is taken (macOS uses 5000 for AirPlay), set `API_PORT` or `WEB_PORT`, for example `API_PORT=5050 npm run demo`, or in PowerShell `$env:API_PORT=5050; npm run demo`.

To try the whole flow: report a found item as the student, check it in as desk staff, then register a second account to claim it (nobody may claim what they reported). Use a second browser or a private window to stay signed in as two people.

## Decisions worth reading about

**Claimants never see what would prove ownership.** Staff write private marks at check-in. They are compared by eye with what the claimant wrote, and the app never scores the answers. The only warning it works out is about timing: a lost report that was made, or changed, after the item was listed. Someone who has claimed an item sees only what the public sees, even if they are staff. An ID card has a generic public title and no public photo. No user is shown another's phone number or email; admins see them, except for accounts registered on a public demo.

**One place changes a status.** Every change to an item, claim or payment goes through [`services/lifecycle.ts`](backend/src/services/lifecycle.ts), inside a database transaction, with the expected current status in the update filter. Two staff approving at the same moment cannot both succeed. Each change writes an audit entry and the notifications that go with it. This is why MongoDB has to run as a replica set.

**Money is held, then shared.** The owner sets a reward, at least a minimum for the category. They pay only after staff approve the claim, and the money is held until the item is handed over: 80% to the finder, rounded down, and the rest to the desk. A finder with no account is owed nothing, so the owner pays the desk's 20% only. A refund before collection is in full.

**The pickup code.** Six digits from a cryptographic random source. Only the claimant is sent it; desk staff type it in and are never shown it. Five wrong tries lock it until staff issue a new one, hand-over requests are rate limited, and each wrong try is recorded. It stops working once used or refunded. The owner can also show a QR code: the digits follow `#`, which browsers do not send to a server, and the page takes them out of the address before it does anything else.

**Waivers and conflicts of interest.** A claimant can ask for no fee, for their own ID card or for hardship. Staff decide, the reason is recorded, and the finder is told that there is no reward (the report form says so beforehand). Nobody may check in, decide, waive or hand over an item they found or are claiming, whatever their role. When a claimant works at the desk that holds the item, the colleague deciding is told.

**Demo accounts.** With `DEMO_MODE=true` there are three one-tap accounts. They are shared by everyone, cannot be changed, and the data is made again each day. The seed refuses to run on a database that already has data.

## Limits

- Payments are a demo provider that always succeeds. No money moves, and there is no M-Pesa connection.
- No email verification, password reset, SMS or email alerts. Notifications are inside the app.
- Rate limits are counted in memory, so they suit one server only. Sign-in tokens are kept in the browser's local storage.
- Photos are stored in MongoDB, with a ceiling of 300 MB in all.
- The desk searches by reference only.
- The Swahili has not yet been reviewed by a person.
- Accessibility was checked with an automatic checker (axe), with the keyboard and with large text. It has **not** been tried with a screen reader.
- Not tried on a real phone, with a phone camera or on a real printer. A phone cannot open the QR codes of a local demo.
- Date and time boxes follow the browser's language, not the one chosen in the app.

## How a real M-Pesa payment would work

This is a plan, not code. What exists is an interface, [`PaymentProvider`](backend/src/services/payments.ts) (start a payment, refund it, release it), with the demo implementation behind it. Details of Safaricom's Daraja API would need to be checked against its current documentation.

1. **Ask.** On "Pay", the server sends an STK push: the owner's phone shows a prompt and they enter their M-Pesa PIN there. The provider answers `pending`, and the claim stays approved. The app already leaves it so, but the claim page assumes that a payment is settled when the request answers, so it would need a waiting state.
2. **Hear back.** Safaricom sends the result to a callback address. **That route does not exist yet.** It should treat what arrives as unproven: find the payment it names, confirm the result by asking Safaricom, and check the amount.
3. **Confirm.** A success calls `lifecycle.confirmPayment`, which changes nothing if the claim is already paid. A result that never arrives has to be looked for by a scheduled job.
4. **Late money.** The approval can expire while the owner is typing their PIN. Money that arrives then must go back. `pay` does this today when the provider answers at once; a callback would need the same, after checking the payment record, so that a repeated message never refunds money already shared out.
5. **Pay out and refund.** After hand-over the finder is paid to their phone (business to customer), and the desk's share stays in the account. A refund goes back to the owner. Payouts and refunds are marked as waiting in the database and retried by a job until the provider accepts them (the late-money refund above is the one that is not); each request carries a key so that a repeat has no second effect. A real provider would have to honour that, and report failures that arrive later.

It would also need a verified phone number for anyone who pays or is paid, which the app does not collect today (the number is optional and unchecked), a registered business account with Safaricom, and HTTPS.

## Since the coursework

The coursework version is kept in the history as [`93e3f2d`](https://github.com/dqmnn/lostandfound/tree/93e3f2d), and its report and slides are in [docs/coursework/](docs/coursework/).

| Coursework | Now |
|---|---|
| JavaScript, no automated tests | Strict TypeScript; unit, API and browser tests, also run by GitHub Actions |
| Users and admins; an admin reviewed claims | Desk staff too, each at one desk |
| A found item was listed as soon as it was reported | Listed once a desk has it, photographed |
| A claim carried a message; one active claim per item | A claim carries a lost report; staff compare competing claims |
| Each controller updated statuses, in separate writes | One service, in transactions |
| Simulated payment with an 80/20 split | Still simulated, behind a provider interface, with refunds and disputes |
| A 4-digit code, typed in by the finder | A 6-digit code, typed in by desk staff, with limited tries |
| Owner and finder saw each other's phone number after payment | No contact details pass between users |
| Admins could delete items | Items are closed, never deleted |

New: waivers, walk-ins, expiry, photo uploads, matching, notifications, an audit log, QR codes and Swahili.

## Layout and commands

| Path | Holds |
|---|---|
| `backend/` | Express API on MongoDB (Mongoose), with Zod checks. Limits and amounts are in `src/config/rules.ts` |
| `frontend/` | React, Vite, Tailwind and TanStack Query. Browser tests are in `e2e/` |
| `scripts/` | `demo` and `check` |
| `docs/` | [Product rules and API](docs/PRODUCT.md), [design](docs/DESIGN.md), [build progress](docs/PROGRESS.md) |

| Command, from the root | Does |
|---|---|
| `npm run setup` | Installs both apps |
| `npm run demo` | Starts both apps with a temporary database and made-up data |
| `npm run check` | Types, lint, tests and build for both apps, side by side. A few minutes; the browser tests use ports 5100 and 5174 |
| `npm start` | The API alone, with your own database. Copy `backend/.env.example` to `backend/.env` and fill it in first |
