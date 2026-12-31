# Agent guide

Smart Campus Lost & Found: a portfolio web app where found items are handed to a campus desk, claimed, checked by staff and collected with a code.

**Read first, in this order:** `docs/PROGRESS.md` (what is done, what is next), then `docs/PRODUCT.md` (rules and API). For anything visual, also `docs/DESIGN.md`. These files are the source of truth, not any earlier chat.

## Commands

Set up by stage 1. If one is missing, stage 1 is not finished.

| Command (root) | Does |
|---|---|
| `npm run setup` | Installs both apps |
| `npm run demo` | Starts both apps with a temporary database and seed data |
| `npm run check` | Types, lint, tests and build for both apps, side by side |

## Conventions

- TypeScript, strict, ES modules. Backend runs `.ts` directly on Node 24: use only erasable syntax (no `enum`, no parameter properties) and write `.ts` in import paths.
- Backend: routes validate with Zod, controllers stay thin, **only `services/lifecycle.ts` changes a status**. Never return a whole database document; use the serializers.
- Frontend: phone first. All visible text comes from the dictionary in `src/lib/i18n`. No text, colour or size written straight into a page if a token or component exists.
- Limits, categories, amounts and time rules live only in `backend/src/config/rules.ts`.
- Bind local servers and test databases to `127.0.0.1`.
- Tests share no data, so files can run in parallel. Fix the cause of a flaky test; never skip or loosen one to get a pass.
- Keep the folder clean: no scratch files, logs, commented-out code or unused dependencies. No new top-level files without a reason.

## Git

- Work on `rebuild`. Small commits, one idea each, plain messages. **Never push to or merge into `main`.**
- **No Claude or AI attribution** in commits or pull requests. The owner allows one exception: commits for the TypeScript conversion, the QR code feature and the Swahili translation may end with `Co-Authored-By: Claude <noreply@anthropic.com>`. Keep those as separate commits.
- Never commit `.env` files or real credentials.

## Never without the owner

Merging to `main`, deploying, using any database other than the temporary one, spending money, creating accounts, adding services that need a key.

## Building a stage

1. Read the files above. Do only your stage in `docs/PROGRESS.md`.
2. Tick each step as it is finished and tested, in the same commit as the work.
3. Before ending: `npm run check` passes, then update the Handover note in `docs/PROGRESS.md` (last done, next step, known problems) and commit. Do not push; the lead does.
4. In your last message say what works, what does not, and what you did not check. Do not describe untested work as done.

## Leading the build ("run the plan")

The lead runs on Opus and does not build stages itself.

1. Take the first unticked stage. Check `git status` is clean and you are on `rebuild`.
2. Check plan usage (`get_usage`). If the 5-hour window is over 60% used, set a one-off timer for a few minutes after it resets, say so, and stop until then.
3. Start one session for the stage: `start_session`, `initiation: "user_asked"` (the owner asked for this), `context: "fresh"`, `use_worktree: false`, `model: "claude-sonnet-5-6"`, `effort: "medium"`. The brief: read `AGENTS.md`, do stage N, plus anything this stage needs to know. One stage at a time; never two sessions in this folder.
4. When it ends, review it yourself: read the diff, run `npm run check`, and look at changed screens at 360px in the browser. Do not rely on its report.
5. Problems go back to that session with `SendMessage`. If it fails twice, fix it yourself or mark the stage blocked in `PROGRESS.md`, notify the owner, and move to a stage that does not depend on it.
6. Push `rebuild`, update the progress page and start the next stage. The page (link in `PROGRESS.md`) draws itself from two files: publish `docs/PROGRESS.md` to it as `progress.txt`, and up to four phone screenshots with `shots.json` (`[{"file":"browse.png","caption":"Browse"}]`). Leave its `index.html` alone, and never make a second page. Notify the owner after Review A, stage 4, Review B, at the end, or whenever something needs them.

Stages marked Opus are done by the lead itself.

## Design skills

`impeccable` and `ui-ux-pro-max` are installed in the owner's user folder. `docs/DESIGN.md` always wins over them. The look is already approved, so skip any step where a skill asks to choose a visual direction or start a decision page.

- `impeccable`: guidance files only. Its launcher and hooks were left out on purpose, because they run a downloaded program after every edit. Follow its "Launcher unavailable" path and do not install it.
- `ui-ux-pro-max`: for looking things up. Do not let it write design files.
