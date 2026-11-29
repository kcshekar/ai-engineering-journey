// TR-03 skill matrix.
import { test } from "node:test"
import assert from "node:assert/strict"
import { buildSkillMatrix } from "../lib/skills.ts"

const item = (id, extra = {}) => ({ id, title: id, platform: "", url: "", cost: "", duration: "", order: 1, why: "", ...extra })
const L1 = { id: 1, title: "t", weeks: "1", description: "", appliesTo: [], weeklyPlan: [], quiz: { questions: [] }, courses: [
  item("doc", { skills: ["RAG", "tokens"], stage: "beginner" }),
  item("p1", { kind: "project", stage: "beginner", skills: ["RAG"], keep: ["repo"] }),
  item("p2", { kind: "project", stage: "advanced", skills: ["evals", "rag"], keep: ["table"] }),
] }
const entry = (ids) => ({ started: true, completed: false, coursesCompleted: ids, quizScore: null, quizAttempts: 0, startedDate: null, completedDate: null, deadline: null, courseTimelines: {} })
const tracks = [{ id: "full", label: "Full", description: "", optional: {} }, { id: "lite", label: "Lite", description: "", optional: { 1: ["advanced"] } }]

test("skills: only project skills are rows; proven, learned and to-do; case-insensitive merge", () => {
  const rows = buildSkillMatrix([L1], { 1: entry(["doc", "p1"]) }, tracks)
  assert.deepEqual(rows.map((r) => `${r.skill}:${r.status}`), ["RAG:proven", "evals:todo"])
  assert.equal(rows[0].projects.length, 2)
  assert.equal(rows[0].learnedFrom, 1)
  assert.deepEqual(rows[0].requiredIn, ["full", "lite"])
  assert.deepEqual(rows[1].requiredIn, ["full"])
  assert.equal(buildSkillMatrix([L1], { 1: entry(["doc"]) }, tracks)[0].status, "learned")
})
