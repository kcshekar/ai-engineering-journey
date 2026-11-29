// P6 mechanics: weekly goal, excellence, XP.
import { test } from "node:test"
import assert from "node:assert/strict"
import { weekStart, weekStats, layerExcellence, computeXp, XP } from "../lib/mechanics.ts"

const days = (...ds) => Object.fromEntries(ds.map((d) => [d, { total: 1, view: 1, notes: 0, code: 0, complete: 0 }]))

test("weekStart: Monday of the week", () => {
  assert.equal(weekStart("2026-11-29"), "2026-11-23") // Sunday
  assert.equal(weekStart("2026-11-23"), "2026-11-23") // Monday
  assert.equal(weekStart("2026-11-25"), "2026-11-23")
})

test("weekStats: an unfinished week never breaks the run; a missed day doesn't either", () => {
  // Weeks of Nov 9 and Nov 16 met the goal (4 days); this week (Nov 23) has 2 days so far, today is Wed Nov 25.
  const a = days("2026-11-09", "2026-11-10", "2026-11-12", "2026-11-14", "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-20", "2026-11-23", "2026-11-25")
  const s = weekStats(a, "2026-11-25")
  assert.equal(s.activeDays, 2)
  assert.equal(s.met, false)
  assert.equal(s.weekStreak, 2)
  assert.equal(s.days.length, 7)
  assert.equal(s.days[3].future, true)
  const met = weekStats({ ...a, ...days("2026-11-24", "2026-11-26") }, "2026-11-26")
  assert.equal(met.met, true)
  assert.equal(met.weekStreak, 3)
})

const item = (id, extra = {}) => ({ id, title: id, platform: "", url: "", cost: "", duration: "", order: 1, why: "", ...extra })
const L = { id: 1, title: "t", weeks: "1", description: "", appliesTo: [], weeklyPlan: [], quiz: { unlockCondition: "", passingScore: 70, questions: [{}] },
  courses: [item("a"), item("p", { kind: "project" }), item("q", { kind: "project", track: "optional" })] }
const lp = (ids, extra = {}) => ({ 1: { started: true, completed: false, coursesCompleted: ids, quizScore: null, quizAttempts: 0, startedDate: null, completedDate: null, deadline: null, courseTimelines: {}, ...extra } })

test("excellence: needs the layer done, a 90%+ quiz and every core project", () => {
  assert.equal(layerExcellence(L, lp(["a", "p"], { quizScore: 80 })).excellent, false)
  const e = layerExcellence(L, lp(["a", "p"], { quizScore: 92 }))
  assert.deepEqual([e.completed, e.quizOk, e.proofDone, e.excellent], [true, true, true, true])
  assert.deepEqual(e.projects, { done: 1, total: 1 })
})

test("XP: projects, quiz points, stages and excellence; nothing for plain items", () => {
  const x = computeXp([L], lp(["a", "p", "q"], { quizScore: 92 }), 2)
  assert.deepEqual(x, { total: XP.project + XP.optionalProject + 92 + 2 * XP.stage + XP.excellence, projects: 150, quizzes: 92, stages: 100, excellence: 200, retrieval: 0 })
  assert.equal(computeXp([L], lp(["a"]), 0).total, 0)
  // Retrieval XP (learned review cards) adds on top.
  assert.equal(computeXp([L], lp(["a"]), 0, 25).total, 25)
  assert.equal(computeXp([L], lp(["a"]), 0, 25).retrieval, 25)
})

test("weekStats: a past week below the goal ends the run; Sunday is the last day of the week", () => {
  const a = days("2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-16", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-29")
  const s = weekStats(a, "2026-11-29")
  assert.equal(s.start, "2026-11-23")
  assert.equal(s.activeDays, 5)
  assert.equal(s.weekStreak, 1) // the week of Nov 16 had 1 day, so the run is just this week
  assert.equal(s.days[6].date, "2026-11-29")
  assert.equal(s.days[6].future, false)
})

test("excellence: a pick group of projects is one unit; nothing to prove counts as met", () => {
  const G = { ...L, quiz: { ...L.quiz, questions: [] }, courses: [item("a"), item("g1", { kind: "project", pickGroup: "g" }), item("g2", { kind: "project", pickGroup: "g" })] }
  const e = layerExcellence(G, lp(["a", "g2"]))
  assert.deepEqual(e.projects, { done: 1, total: 1 })
  assert.equal(e.excellent, true)
  const N = { ...L, quiz: { ...L.quiz, questions: [] }, courses: [item("a")] }
  assert.equal(layerExcellence(N, lp(["a"])).excellent, true)
})
