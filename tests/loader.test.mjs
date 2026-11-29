// Run with: npm test   (Node's built-in runner; Node 22.18+ loads the .ts modules directly)
import { test } from "node:test"
import assert from "node:assert/strict"
import { randomBytes, scryptSync } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import {
  getRequiredCount, countDoneUnits, isLayerWorkDone, isQuizUnlocked, applyItemToggle, getLayerHours, getStageProgress,
  getResumeItem, countStreak, makeToggleUndo, getNextOpenItem, isHiddenWhenDone,
  formatDay, noteSnippet, getProjectsByLayer,
} from "../lib/loader.ts"
import { verifyPassword, hashPassword } from "../lib/password.ts"

const item = (id, extra = {}) => ({ id, title: id, platform: "", url: "", cost: "", duration: "", order: 1, why: "", ...extra })
const layer = (courses, extra = {}) => ({ id: 9, title: "t", weeks: "1-2", description: "", appliesTo: [], weeklyPlan: [], quiz: { unlockCondition: "", passingScore: 70, questions: [] }, courses, ...extra })
const entry = (ids, extra = {}) => ({ started: false, completed: false, coursesCompleted: [...ids], quizScore: null, quizAttempts: 0, startedDate: null, completedDate: null, deadline: null, courseTimelines: {}, ...extra })

// core a, core b, optional c, pick group g = {d, e}
const L = layer([
  item("a", { hours: 2 }),
  item("b", { hours: 1 }),
  item("c", { track: "optional", hours: 4 }),
  item("d", { pickGroup: "g", hours: 3 }),
  item("e", { pickGroup: "g", hours: 5 }),
])

test("required units: core items count, optional items never, a pick group once", () => {
  assert.equal(getRequiredCount(L), 3)
  assert.equal(countDoneUnits(L, ["c"]), 0)
  assert.equal(countDoneUnits(L, ["a", "e"]), 2)
  assert.equal(countDoneUnits(L, ["a", "d", "e"]), 2)
})

test("layer work is done when every unit is done, and never for a layer with no core items", () => {
  assert.equal(isLayerWorkDone(L, ["a", "b", "d"]), true)
  assert.equal(isLayerWorkDone(L, ["a", "b", "c"]), false)
  assert.equal(isLayerWorkDone(layer([item("x", { track: "optional" })]), ["x"]), false)
})

test("hours: optional apart, a pick group counted once at its first member", () => {
  assert.deepEqual(getLayerHours(L), { required: 6, optional: 4 })
})

test("toggle: finishing the last unit completes the layer with today's date", () => {
  const lp = entry(["a", "b"])
  applyItemToggle(L, lp, "e")
  assert.equal(lp.completed, true)
  assert.match(lp.completedDate, /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(lp.started, true)
})

test("toggle: an extra optional or pick-group item keeps the first completion date", () => {
  const lp = entry(["a", "b", "d"], { completed: true, completedDate: "2026-01-01" })
  applyItemToggle(L, lp, "c")
  applyItemToggle(L, lp, "e")
  assert.equal(lp.completed, true)
  assert.equal(lp.completedDate, "2026-01-01")
})

test("toggle: unticking a required item clears completion", () => {
  const lp = entry(["a", "b", "d"], { completed: true, completedDate: "2026-01-01" })
  applyItemToggle(L, lp, "a")
  assert.equal(lp.completed, false)
  assert.equal(lp.completedDate, null)
})

test("toggle: a layer finished before new core items were added stays finished (decision 0001)", () => {
  const lp = entry(["a"], { completed: true, completedDate: "2026-01-01" })
  applyItemToggle(L, lp, "b")
  applyItemToggle(L, lp, "b")
  assert.equal(lp.completed, true)
  assert.equal(lp.completedDate, "2026-01-01")
})

test("quiz unlock: the stored completed flag or finished work", () => {
  const progress = (lp) => ({ layerProgress: { "9": lp } })
  assert.equal(isQuizUnlocked(L, progress(entry(["a"]))), false)
  assert.equal(isQuizUnlocked(L, progress(entry(["a"], { completed: true }))), true)
  assert.equal(isQuizUnlocked(L, progress(entry(["a", "b", "e"]))), true)
  assert.equal(isQuizUnlocked(L, { layerProgress: {} }), false)
})

test("password: hashPassword output verifies, a wrong password or bad format fails", () => {
  const salt = randomBytes(16)
  const stored = `scrypt:${salt.toString("hex")}:${scryptSync("correct horse battery", salt, 64).toString("hex")}`
  assert.equal(verifyPassword("correct horse battery", stored), true)
  assert.equal(verifyPassword("wrong horse battery", stored), false)
  assert.equal(verifyPassword("correct horse battery", undefined), false)
  assert.equal(verifyPassword("correct horse battery", "plain-text-password"), false)
  assert.equal(verifyPassword("", stored), false)
  const made = hashPassword("another long password")
  assert.match(made, /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/)
  assert.equal(verifyPassword("another long password", made), true)
  assert.notEqual(hashPassword("same"), hashPassword("same"), "every hash gets a new salt")
})

test("real content: every layer has core work and its ids are unique across the roadmap", () => {
  const base = path.join(import.meta.dirname, "..", "data", "roadmaps", "ai-engineering")
  const seen = new Set()
  for (const dir of fs.readdirSync(base).filter((d) => /^layer-\d+$/.test(d))) {
    const l = JSON.parse(fs.readFileSync(path.join(base, dir, "layer.json"), "utf8"))
    assert.ok(getRequiredCount(l) > 0, `${dir} has no core work`)
    for (const c of l.courses) {
      assert.ok(!seen.has(c.id), `duplicate id ${c.id}`)
      seen.add(c.id)
    }
  }
  for (const id of ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"]) assert.ok(seen.has(id), `progress id ${id} is gone`)
})

test("stage progress: required units per stage in order, a pick group once in its stage, optional never", () => {
  const S = layer([
    item("x", { stage: "advanced" }),
    item("a", { stage: "beginner" }),
    item("b", { stage: "beginner", track: "optional" }),
    item("d", { stage: "intermediate", pickGroup: "g" }),
    item("e", { stage: "intermediate", pickGroup: "g" }),
  ])
  assert.deepEqual(getStageProgress(S, ["e", "b"]), [
    { stage: "beginner", done: 0, required: 1 },
    { stage: "intermediate", done: 1, required: 1 },
    { stage: "advanced", done: 0, required: 1 },
  ])
})

// UX-01 resume: two layers; L1 is done, L2 = core x (order 2), pick group h = {y (order 1), z}, optional w.
const R1 = layer([item("a")], { id: 1 })
const R2 = layer([
  item("x", { order: 2 }),
  item("y", { order: 1, pickGroup: "h" }),
  item("z", { order: 3, pickGroup: "h" }),
  item("w", { order: 4, track: "optional" }),
], { id: 2 })
const RP = { 1: entry(["a"], { completed: true }), 2: entry([]) }
const T = "2026-11-29"

test("resume: the most recently opened unticked item wins, also an optional one", () => {
  const r = getResumeItem([R1, R2], RP, [
    { courseId: "x", lastEngaged: "2026-11-20" },
    { courseId: "w", lastEngaged: "2026-11-28" },
  ], T)
  assert.equal(r.item.id, "w")
  assert.equal(r.layerId, 2)
  assert.equal(r.reason, "recent")
  assert.equal(r.lastEngaged, "2026-11-28")
})

test("resume: ticked items, done pick groups, stale and unknown ids are skipped", () => {
  const rp = { ...RP, 2: entry(["z"]) }
  const r = getResumeItem([R1, R2], rp, [
    { courseId: "z", lastEngaged: "2026-11-29" },
    { courseId: "y", lastEngaged: "2026-11-29" },
    { courseId: "gone", lastEngaged: "2026-11-29" },
    { courseId: "w", lastEngaged: "2026-11-01" },
    { courseId: "a", lastEngaged: "2026-11-29" },
  ], T)
  assert.equal(r.item.id, "x")
  assert.equal(r.reason, "next")
  assert.equal(r.lastEngaged, null)
})

test("resume: with nothing opened, the first open core unit of the current layer by order", () => {
  assert.equal(getResumeItem([R1, R2], RP, [], T).item.id, "y")
  assert.equal(getResumeItem([R1, R2], { ...RP, 2: entry(["y", "x"]) }, [], T), null)
})

test("streak: consecutive active days ending today; a quiet today so far doesn't break it", () => {
  const m = { "2026-11-29": { total: 1 }, "2026-11-28": { total: 3 }, "2026-11-26": { total: 1 } }
  assert.equal(countStreak(m, T), 2)
  // The morning after: nothing yet on the 30th, so the run through the 29th still counts.
  assert.equal(countStreak(m, "2026-11-30"), 2)
  // A whole missed day does break it.
  assert.equal(countStreak(m, "2026-12-01"), 0)
})

test("resume: timestamps pick the item opened last on the same day", () => {
  const r = getResumeItem([R1, R2], RP, [
    { courseId: "w", lastEngaged: "2026-11-29T08:00:00.000Z" },
    { courseId: "x", lastEngaged: "2026-11-29T15:30:00.000Z" },
  ], T)
  assert.equal(r.item.id, "x")
  assert.equal(r.reason, "recent")
})

test("resume: once the last opened item is done, an older open item doesn't come back", () => {
  const rp = { ...RP, 2: entry(["x"]) }
  const r = getResumeItem([R1, R2], rp, [
    { courseId: "w", lastEngaged: "2026-11-27T10:00:00.000Z" },
    { courseId: "x", lastEngaged: "2026-11-28T10:00:00.000Z" },
  ], T)
  assert.equal(r.reason, "next")
  assert.equal(r.item.id, "y")
})

test("toggle undo: restores the item and the layer's start and completion fields", () => {
  const fresh = entry([], { started: false })
  const undoFirst = makeToggleUndo(L, structuredClone(fresh), "a")
  applyItemToggle(L, fresh, "a")
  assert.equal(fresh.started, true)
  undoFirst(fresh)
  assert.deepEqual(fresh, entry([], { started: false }))

  const done = entry(["a", "b", "d"], { started: true, startedDate: "2026-10-01", completed: true, completedDate: "2026-11-01" })
  const undoUntick = makeToggleUndo(L, structuredClone(done), "a")
  applyItemToggle(L, done, "a")
  assert.equal(done.completed, false)
  undoUntick(done)
  assert.equal(done.completed, true)
  assert.equal(done.completedDate, "2026-11-01")
  assert.ok(done.coursesCompleted.includes("a"))
})

test("next open item: lowest order open core unit; done pick groups and optional items are skipped", () => {
  assert.equal(getNextOpenItem(R2, []).id, "y")
  assert.equal(getNextOpenItem(R2, ["z"]).id, "x")
  assert.equal(getNextOpenItem(R2, ["z", "x"]), null)
  assert.equal(getNextOpenItem(R2, ["w", "y"]).id, "x")
})

test("hide done: ticked items hide; a picked group hides its unticked core members; optional only when ticked", () => {
  const ids = (done) => R2.courses.filter((c) => isHiddenWhenDone(R2, done, c)).map((c) => c.id)
  assert.deepEqual(ids([]), [])
  assert.deepEqual(ids(["y"]), ["y", "z"])
  assert.deepEqual(ids(["w"]), ["w"])
  const P = layer([item("p", { kind: "project" }), item("o", { pickGroup: "g", track: "optional" }), item("q", { pickGroup: "g" })])
  assert.deepEqual(P.courses.filter((c) => isHiddenWhenDone(P, ["q"], c)).map((c) => c.id), ["q"])
})

test("formatDay: a date key or timestamp as fixed text", () => {
  assert.equal(formatDay("2026-11-12"), "12 Nov 2026")
  assert.equal(formatDay("2026-01-05T10:00:00.000Z"), "5 Jan 2026")
})

test("noteSnippet: markdown becomes plain text and long notes are cut at a word", () => {
  assert.equal(noteSnippet("# Title\n\n- **bold** and `code`\n- [link](http://x)\n```py\nprint(1)\n```\nend"), "Title bold and code link end")
  assert.equal(noteSnippet("use `get_layer_notes` and my_var_name; 2 * 3 * 4, _really_ ~~old~~"), "use get_layer_notes and my_var_name; 2 * 3 * 4, really old")
  const long = noteSnippet("word ".repeat(100), 30)
  assert.ok(long.endsWith("…") && long.length <= 31)
})

test("projects by layer: only project items, in order, with done state; layers without projects or proof drop out", () => {
  const A = layer([item("p2", { kind: "project", order: 2 }), item("x"), item("p1", { kind: "project", order: 1 })], { id: 1 })
  const B = layer([item("y")], { id: 2 })
  const C = layer([], { id: 3, portfolioProof: { title: "t", evidence: [] } })
  const g = getProjectsByLayer([B, C, A], { 1: entry(["p2"]) })
  assert.deepEqual(g.map((x) => x.layer.id), [1, 3])
  assert.deepEqual(g[0].projects.map((p) => [p.item.id, p.done]), [["p1", false], ["p2", true]])
})
