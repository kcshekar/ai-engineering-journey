---
type: plan
title: Learning mechanics (P6 of ux-course-upgrade)
status: active
size: M
updated: 2026-11-29
covers: [app/, components/, lib/, types/index.ts, lib/db/schema.ts, tests/, app/globals.css]
---

# Learning mechanics

P6 of `docs/plans/ux-course-upgrade.md`, split out as that plan asks. It adds mechanics that make learning stick: a spaced review queue, a hint ladder with a saved pass state, a forgiving streak with an accessible heatmap, a weekly review, stage checkpoints, completion vs excellence, and XP tied to real work. **Size M**: one new table, one new column and one new dependency, all behind your approval, plus UI over existing data.

Main sources: `docs/research/04-modern-ux.md` (C, #3, #5, #9, #10) and `03-krishnaik.md` (#5).

## Requirements (the user's words)

| # | Requirement | Task |
|---|---|---|
| R3 | "which makes our application stand out" | all |
| R14 | "Proceed with all the phases and steps at once, after you are done with development let me know the status" (2026-11-29) | T3–T5 now; T1, T2 and the pass-state part of T3 wait for your approval (the main plan's P6 entry rule) |
| R15 | "Approved G1-G3" (2026-11-29) | T1, T2, T3 |

## Tools for this plan

- Skills: `dataviz` (heatmap, tooltip), `design:accessibility-review` at the exit.
- Subagents: the `reviewer` agent after each task.
- Second opinion: Gemini on the FSRS data model before T1 (optional; the table is easy to drop).

## Gates (main plan P6 entry: "you approve `ts-fsrs` and the `reviews` table"): all three approved 2026-11-29

| Gate | What | Why it waits | Reversal |
|---|---|---|---|
| G1 | `npm install ts-fsrs` (v6; needs Node 24+; local is 26.13, Vercel's Node version unchecked) | new dependency | `npm uninstall ts-fsrs` |
| G2 | `reviews` table (`id, user_id, card_id, due, stability, difficulty, reps, lapses, state, last_review`), then `npm run migrate` and a check query | schema change on the Turso DB that Vercel also uses | `DROP TABLE reviews;` after you confirm |
| G3 | `course_meta.challenge_passed` integer column (0/1) for LM-03's saved pass state | schema change, same DB | drop the column (SQLite 3.35+) |

## Phases

### P6: Learning mechanics
- Entry: P4 done (2026-11-29). G1–G3 approved 2026-11-29.
- [x] T1 (G1, G2) `reviews` table → `npm run migrate` on dev → check query. Done 2026-11-29: `ts-fsrs` 6.0.1 installed (adds one dependency, `@open-spaced-repetition/srs-kit`). The table has the planned columns plus `learning_steps` and `scheduled_days`, which a ts-fsrs v6 card needs to be rebuilt; unique index `reviews_user_card`. Check query on dev: every column present, the unique index there, 0 rows; `course_meta.challenge_passed` INTEGER default false, the 6 existing rows filled (0 null).
- [x] T2 (G1, G2) LM-01, LM-02: review queue page over Must-know terms and quiz questions (recall first, then reveal), FSRS scheduling, a due badge on the dashboard. Done 2026-11-29: `lib/reviews.ts` (149 cards with stable ids `t:<layer>:<slug>` and `q:<layer>:<qid>`; FSRS scheduling; the queue: due cards most overdue first, then up to 10 new cards from layers you've started; retrieval XP 5 per learned card), tested. `POST /api/reviews` rates one card (checked id that must exist in the roadmap, rating 1–4; FSRS runs on the server clock). `/review`: the answer stays hidden until Space or "Show answer"; four rating buttons show when the card comes back; keys 1–4; a card you miss comes back in the same session; a live progress line; a done screen. Each rating logs a `review` activity (counts toward the day's total, so review days are active days). The due badge sits on the dashboard's weekly card; the palette has a Review entry; XP on the dashboard and map includes retrieval XP.
- [x] T3 LM-03 (pass state done 2026-11-29: a run where every check passes saves `challengePassed`, and a later failed run never clears it (the API accepts only `true`); a "Passed" pill on the challenge and a "Challenge passed" badge on the item row): the hint ladder and the per-check result list already exist (P1 era). Add a pass summary that counts as practice (no DB): done, checked 2026-11-29; `handleRun` in `components/CoursePanel.tsx` prints "All N checks passed" or "N of M checks passed" and logs `code` activity, which feeds the streak and the weekly goal. The saved pass state and its badge wait for G3.
- [x] T4 LM-04 (done 2026-11-29: `weekStats`, tested; the heatmap is an ARIA grid with one Tab stop, arrow keys and a tooltip on hover and focus, a "Show as table" view, heat steps at least 3:1, and today always on the grid, which fixes an old range bug; a weekly card on the dashboard): streak forgiveness (a weekly goal: active days per week, so one missed day doesn't zero the week), an honest heatmap (focusable cells, a "Show as table" fallback); UX-16 weekly review card (this week vs your goal, what you finished, what's next); DS-06 Tooltip for heatmap cells (keyboard and touch, replacing `title`); low heat steps raised to 3:1.
- [x] T5 (done 2026-11-29: checkpoints on the layer page that open the stage project's Notes tab; `layerExcellence` and `computeXp`, tested; excellence on the layer header and the layers list; XP and rank on the dashboard and the map) LM-05 UI: each stage's checkpoint question on the layer page, answered in the stage project's notes. LM-06: completion (core items) vs excellence (every quiz ≥90% and the portfolio proof projects built), shown per layer and overall. LM-07: XP from projects, quiz scores and cleared stages, never from clicks or views; retrieval XP joins after T2.
- Exit: `npm run verify` green · tests for the streak, XP and excellence rules (and scheduling, after T2) · migration check query output (after T1) · manual review session (after T2).
  - 2026-11-29 exit run: verify green (79 tests, lint 0 warnings) · the check query output is in T1 · review session driven in Chrome over CDP on a temporary preview route with the real cards (the API stubbed, since logged-in pages need your password): focus starts on "Show answer", Space reveals and moves focus to "Good", the buttons show FSRS intervals (1m, 6m, 10m, 8d), "Again" brings the card back at the end, the multiple-choice card marks the right option, the open question shows its hint, the done screen counts 3 cards in 4 ratings; both themes at 1280 and a true 390 px, no sideways scroll. The live API answers 401 without a session. **Yours:** one real session while logged in (the first rating writes the first `reviews` row).
- Rollback: revert the commits; `DROP TABLE reviews;` and drop `challenge_passed` after you confirm.

## Parking lot

- Streak freezes you can spend (needs stored state; the weekly goal covers forgiveness for now).
- Make the Vercel Node version explicit (Project Settings → Node.js 24.x, or `"engines": {"node": ">=24"}` in package.json): `ts-fsrs` 6 declares Node ≥24. Unverified which version Vercel uses for this project.
- Preview intervals on the rating buttons use the browser clock while the stored schedule uses the server's; a skewed clock only mislabels the buttons (reviewer, low).
- A "Review" link in the header nav (today: the dashboard badge and the palette); the header already needed tightening at 390 px.
- A daily cap on new cards (today it is 10 per session; "Another 10 new cards" starts another session).
- A user-set weekly goal (fixed at 4 days a week until settings exist).
- Keep a best quiz score next to the latest one (excellence and quiz XP use the latest, so a lower retake lowers them). Either save `max(old, new)` in `handleSaveQuiz` (changes what "last score" means in the quiz section) or add a `best_quiz_score` column (a schema change, so it needs your approval like G3).
