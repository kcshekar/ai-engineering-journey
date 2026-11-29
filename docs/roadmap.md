# Roadmap

## Now
- No active plan. The UX and course upgrade (`ux-course-upgrade`, decision 0002, with `quest-map` for P5 and `review-queue` for P6) is built on `feat/ux-course-p2` → `-p3` → `-p4` (last commit `8e80f04`, P8 T1 code-review fixes). Its plan files were deleted on 2026-11-30; git history has them. Tracker: `docs/research/tracker.md`.
- Yours, before merging: push `feat/ux-course-p2`, `-p3`, `-p4` and open the PRs; logged-in checks (offline notes from P1, screenshots, a note saved in a drawer showing on Notes, one real review session, whose first rating writes the first `reviews` row); check which Node version Vercel uses (`ts-fsrs` 6 declares Node ≥24).
- Last step (P8 T3), on your go: merge p2 → p3 → p4 into main in order, then `npm run verify` and `npm run build` on main. Rollback: revert the merge commit. The `reviews` table and `course_meta.challenge_passed` are already live on the shared Turso DB (dev and Vercel).
- Yours: remove `AUTH_USER_EMAIL` and `AUTH_USER_PASSWORD_HASH` from `.env` if they are still there.
- Optional: purge `download`, `memory/project_learningtracker.md` and the deleted employer docs from git history. The retired password in old commits must never be reused.

## Next
- `npm audit` (2026-11-23, on Next 16): 6 left (4 moderate, 2 low), no high or critical.
  - esbuild through drizzle-kit (moderate): dev tool only; affects `drizzle-kit studio` while it runs.
  - dompurify through monaco-editor (moderate): the editor loads its code from a CDN at runtime, so this copy is not what runs.
- Carried over from the UX and course upgrade plans (parking lots):
  - Make the Vercel Node version explicit (Project Settings → Node.js 24.x, or `"engines": {"node": ">=24"}` in package.json).
  - Undo pressed while the first save is still running can leave client and server apart if that save fails (same race as a fast double click); fix with a per-layer save queue that drops superseded writes.
  - Five pages and routes repeat the DB-row-to-`LayerProgressEntry` mapping; move them onto `getLayerProgressMap` in `lib/progress-data.ts`.
  - Keep a best quiz score next to the latest (excellence and quiz XP use the latest, so a lower retake lowers them): save `max(old, new)`, or a `best_quiz_score` column (schema change, needs your approval).
  - Review: rating-button intervals use the browser clock while the schedule uses the server's (only labels are off on a skewed clock); a "Review" link in the header nav; a daily cap on new cards (today 10 per session).
  - A user-set weekly goal (fixed at 4 active days until settings exist); spendable streak freezes (needs stored state).

## Later
- Multi-user support, monitoring and data export (from the old gaps list, now deleted; git history has it).
- Ideas from the roadmap research, not built yet:
  - an MCP server over your notes and progress, so Claude Code can tutor from them
  - several career routes, and route orderings (GenAI-first vs fundamentals-first)
  - "mutant" wrong solutions that the challenge tests must catch
  - an AI tutor per topic, related roadmaps and an FAQ block (LM-08 hint-first tutor panel needs a provider and API-key decision: its own plan)
  - UX-19 cross-tab sync; tool logos on map nodes (needs a logo source and licence); cross-roadmap stops (only one roadmap today)
  - gated content (brochures, FAQ answers, login dashboards): see `docs/research/README.md`
- A real topic tree (option 3 in decision 0001), only if the flat item list starts to hurt.
