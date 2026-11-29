---
type: plan
title: Quest map, navigation and tracks (P5 of ux-course-upgrade)
status: active
size: M
updated: 2026-11-29
covers: [app/, components/, lib/, types/index.ts, data/roadmaps/ai-engineering/, scripts/check-content.mjs, tests/, app/globals.css]
---

# Quest map, navigation and tracks

P5 of `docs/plans/ux-course-upgrade.md`, split out as that plan asks. It gives the roadmap a visual map, focused study slices, a command palette, filters, tracks and tool-choice cards. **Size M**: new pages and components over the existing data, with no database change (the track choice is a cookie, and the tracks themselves are JSON).

Every task maps to a tracker row in `docs/research/tracker.md`. The main source is `docs/research/03-krishnaik.md` (sections 1, 2, 6 and 8).

## Requirements (the user's words)

| # | Requirement | Task |
|---|---|---|
| R3 | "which makes our application stand out" | T1–T5 |
| R6 | "Plan everything in step by step phases with individual plans if required" | this file |
| R14 | "Proceed with all the phases and steps at once, after you are done with development let me know the status" (2026-11-29) | all |

## Tools for this plan

- Skills: `frontend-design` and `ui-ux-pro-max` ideas for the map; `design:accessibility-review` at the exit.
- Subagents: the `reviewer` agent after each task.
- Models: Opus throughout (this session).
- Second opinion: none; every choice here is easy to reverse.

## Decisions (easy to reverse, so no decision record)

- **Map route:** a new `/map` page and a "Map" nav item. `/layers` stays as the list view.
- **Stops:** one stop per layer stage (beginner, intermediate, advanced) from `stages[]`, plus a larger "boss" node for the stage's project. Stop id: `L<layer>-<stage>`.
- **Slices:** `/layers/N?items=c301-c304,c309&stop=L3-beginner`. Ranges expand within one id prefix, at most 500 ids wide, then sort and dedupe; the writer compresses back to ranges.
- **Return to stop:** finishing the last item of a slice shows a toast and a banner button "Back to the map". Navigating away on its own would take the page away from you, so it doesn't. `/map?stop=<id>` scrolls to the node and flashes it, or just outlines it under reduced motion.
- **Tracks:** `data/roadmaps/ai-engineering/tracks.json` lists Full (default), Applied AI, Agentic AI, FDE, and the research table's optional Model and inference track (`05-curriculum-2026.md` §4). Each one marks layers as required or optional, and `check-content` validates the file. The choice lives in a `track` cookie, so server pages render the right percentages with no flash; this differs from the main plan's "JSON or localStorage". Choosing a track changes the overall %, the layer badges and the map. Item ids and stored progress are untouched.
- **XP:** stays in P6 T5, where it is tied to retrieval. The map shows ranks earned instead.

## Phases

### P5: Map, navigation and tracks
- Entry: P2 and P4 done (P4 exit checked 2026-11-29).
- [x] T1 UX-12 `/map`: quest card (overall % ring, current rank, ranks earned, "Up next → Continue"), vertical zig-zag stops on an SVG trail (lit for done segments), boss nodes for projects, and a stop drawer (kicker, rank to earn, checkpoint, the stage's items, "Continue" opens the slice).
- [x] T2 UX-15 slice parse and compress helpers (tested); UX-13 focus mode on the layer page ("Only these items" / "Show all", "item N of M", prev/next in the drawer); UX-14 return to the stop.
- [x] T3 UX-10 command palette (Ctrl/Cmd+K: items, layers, terms, your notes) and a shortcut sheet (?); UX-11 filter chips on the layer page (not done, has notes, kind, price, stage, skill).
- [x] T4 TR-01 `tracks.json` plus checker rules, a track picker, and the track applied to overall %, layer badges and the map.
- [x] T5 UX-18 "Pick this if / Skip if" on pick-group items (`pickIf`/`skipIf` content plus checker rules).
- Exit: `npm run verify` green · new helpers tested · keyboard-only walkthrough: map → stop → slice → item → palette · accessibility review · screenshots in both themes and at phone width.
  - 2026-11-29 done: `lib/quest.ts` (`buildQuest`, `sliceStatus`), `lib/slices.ts`, `lib/search-index.ts`, `lib/tracks.ts`, all tested; `/map` with a quest card, zig-zag stops and boss nodes on an SVG trail and a stop drawer; focus slices with a focus bar, prev/next in the drawer and the way back to the map; the Ctrl/⌘+K palette and the `?` sheet; filter chips and clickable skills; `tracks.json` (5 tracks) with checker rules and a cookie-based picker on the dashboard and map; "Pick this if / Skip if" on all 22 pick-group items. Three reviewer passes (Opus): no high issues; every medium and low finding fixed. The fixes included the map and the layer page agreeing on "cleared" (core units, pick groups once), no duplicate palette keys, the track picker keeping focus, a completed layer staying done on the map, and the pick/skip lines corrected for accuracy.
  - 2026-11-29 exit run: verify green (68 tests, lint 0 warnings) · keyboard walkthrough in Chrome over CDP: map → Enter on a stop → drawer (focus in, Escape returns focus) → Continue link to the slice → focus bar → drawer prev/next → Ctrl+K palette → ↓ → Enter · accessibility: covered by the reviewer passes and the P6 review (targets ≥24px, contrast from tokens, ARIA patterns) · screenshots in both themes at 1280 and a true 390 px (device emulation; the header padding was fixed for it).
- Rollback: revert the commits and delete the `track` cookie (there is no DB change).

## Parking lot

- Tool logos on map nodes (needs a logo source and its licence).
- Cross-roadmap stops (one item reused by several roadmaps): only one roadmap exists today.
