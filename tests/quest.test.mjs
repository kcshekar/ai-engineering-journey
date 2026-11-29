// UX-12 quest map model.
import { test } from "node:test"
import assert from "node:assert/strict"
import { buildQuest, FIRST_RANK, sliceStatus } from "../lib/quest.ts"

const item = (id, extra = {}) => ({ id, title: id, platform: "", url: "", cost: "", duration: "", order: 1, why: "", ...extra })
const layer = (id, courses, extra = {}) => ({ id, title: `L${id}`, weeks: "1", description: "", appliesTo: [], weeklyPlan: [], quiz: { unlockCondition: "", passingScore: 70, questions: [] }, courses, ...extra })
const entry = (ids, extra = {}) => ({ started: true, completed: false, coursesCompleted: ids, quizScore: null, quizAttempts: 0, startedDate: null, completedDate: null, deadline: null, courseTimelines: {}, ...extra })

const L1 = layer(1, [
  item("a", { stage: "beginner", order: 1 }), item("p", { stage: "beginner", kind: "project", order: 2 }),
  item("b", { stage: "intermediate", order: 3 }), item("o", { stage: "intermediate", track: "optional", order: 4 }),
], { stages: [
  { stage: "beginner", kicker: "Start", rank: "Builder", color: "accent", checkpoint: "Why?", project: "p" },
  { stage: "intermediate", kicker: "Next", rank: "Expert", color: "cyan", checkpoint: "How?" },
] })
const L2 = layer(2, [item("c", { stage: "beginner" })])

test("quest: a stop per layer stage, in order, with metadata, boss, slice and states", () => {
  const q = buildQuest([L2, L1], { 1: entry(["a", "p"]) })
  assert.deepEqual(q.stops.map((s) => `${s.id}:${s.state}`), ["L1-beginner:done", "L1-intermediate:current", "L2-beginner:todo"])
  const [s1, s2] = q.stops
  assert.equal(s1.rank, "Builder")
  assert.deepEqual(s1.boss, { id: "p", title: "p", done: true, hours: null })
  assert.equal(s1.slice, "a,p")
  assert.deepEqual(s2.next, { id: "b", title: "b" })
  assert.equal(q.rank, "Builder")
  assert.equal(q.ranksEarned, 1)
  assert.equal(q.ranksTotal, 3)
  assert.equal(q.percent, 50) // required units a, p, b, c (o is optional); a and p are done
})

test("quest: no progress starts as Recruit; optional layers are never current and don't count", () => {
  const q = buildQuest([L1, L2], {}, (layerId) => layerId === 1)
  assert.equal(q.rank, FIRST_RANK)
  assert.equal(q.current.id, "L2-beginner")
  assert.equal(q.ranksTotal, 1)
  assert.equal(q.percent, 0)
  assert.ok(q.stops.filter((s) => s.layerId === 1).every((s) => s.optional))
})

test("quest: a completed layer's stage with no required units counts as done", () => {
  const L3 = layer(3, [item("x", { stage: "advanced", track: "optional" })])
  const q = buildQuest([L3], { 3: entry([], { completed: true }) })
  assert.equal(q.stops[0].state, "done")
})

test("slice status: core units with a pick group counted once; optional items don't block clearing", () => {
  const L = layer(5, [item("a", { order: 1 }), item("g1", { pickGroup: "g", order: 2 }), item("g2", { pickGroup: "g", order: 3 }), item("o", { track: "optional", order: 4 })])
  const ids = ["a", "g1", "g2", "o"]
  assert.deepEqual(sliceStatus(L, ids, []), { done: 0, total: 2, cleared: false, next: L.courses[0] })
  assert.equal(sliceStatus(L, ids, ["a"]).next.id, "g1")
  const s = sliceStatus(L, ids, ["a", "g2"])
  assert.equal(s.cleared, true)
  assert.equal(s.done, 2)
  assert.equal(s.next.id, "g1") // nothing core left: the first unticked item, offered as optional practice
  assert.equal(sliceStatus(L, ["o"], ["o"]).cleared, true)
})

test("quest: a stage with only optional items never becomes current and earns no rank", () => {
  const L4 = layer(4, [item("x", { stage: "beginner" }), item("y", { stage: "advanced", track: "optional" })])
  const q = buildQuest([L4], { 4: entry(["x"]) })
  assert.equal(q.current, null)
  assert.equal(q.ranksTotal, 1)
  assert.equal(q.ranksEarned, 1)
})

test("quest: a layer flagged completed keeps every stage done, even with new open core items", () => {
  const q = buildQuest([L1], { 1: entry(["a"], { completed: true }) })
  assert.ok(q.stops.every((s) => s.state === "done"))
  assert.equal(q.current, null)
})
