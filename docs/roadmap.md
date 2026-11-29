# Roadmap

## Now
- Active plan: `docs/plans/ux-course-upgrade.md` (decision 0002), with `docs/plans/quest-map.md` (P5) and `docs/plans/review-queue.md` (P6). Tracker: `docs/research/tracker.md`.
- Done: P0–P1 (merged, PR #1), P2 on `feat/ux-course-p2`, P3 on `feat/ux-course-p3`, P4 T1–T3 on `feat/ux-course-p4` (each stacked on the one before).
- Done and committed (`e25d356`, 2026-11-29): P4 T4 (My notes, generated projects), P5 (quest map, focus slices, palette, filters, tracks, pick/skip), P6 (review queue with FSRS, saved challenge pass, weekly goal, accessible heatmap, checkpoints, excellence, XP), P7 (`/skills`, tracker sweep, FX-14). Verify green (79 tests). The `reviews` table and `course_meta.challenge_passed` are live on the Turso DB (the one Vercel also uses).
- Yours: one real review session while logged in; check which Node version Vercel uses (`ts-fsrs` 6 declares Node ≥24).
- Done, not committed yet: P8 T1 code-review fixes (palette over drawers, streak, note dates, heatmap reviews, track-complete hero, track picker).
- Yours: push `feat/ux-course-p2`, `-p3`, `-p4`; open the PRs; logged-in checks (offline notes from P1, screenshots, a note saved in a drawer showing on Notes). Next task: P8 T2 (docs pass, then delete the plan files), then T3 merge on your go.
- Yours: remove `AUTH_USER_EMAIL` and `AUTH_USER_PASSWORD_HASH` from `.env` if they are still there.
- Optional: purge `download`, `memory/project_learningtracker.md` and the deleted employer docs from git history. The retired password in old commits must never be reused.

## Next
- `npm audit` (2026-11-23, on Next 16): 6 left (4 moderate, 2 low), no high or critical.
  - esbuild through drizzle-kit (moderate): dev tool only; affects `drizzle-kit studio` while it runs.
  - dompurify through monaco-editor (moderate): the editor loads its code from a CDN at runtime, so this copy is not what runs.

## Later
- Multi-user support, monitoring and data export (from the old gaps list, now deleted; git history has it).
- Ideas from the roadmap research, not built yet:
  - a spaced-repetition review queue (needs a DB table)
  - an MCP server over your notes and progress, so Claude Code can tutor from them
  - several career routes, and route orderings (GenAI-first vs fundamentals-first)
  - "mutant" wrong solutions that the challenge tests must catch
  - an AI tutor per topic, related roadmaps and an FAQ block
- A real topic tree (option 3 in decision 0001), only if the flat item list starts to hurt.
