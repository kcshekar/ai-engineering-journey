// P6 T2: review cards, FSRS scheduling, the queue and retrieval XP.
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { buildCards, buildQueue, scheduleReview, previewIntervals, formatInterval, retrievalXp, openLayersOf, CARD_ID, NEW_PER_SESSION, REVIEW_XP } from "../lib/reviews.ts"

const layer = (id, terms, questions) => ({
  id, title: `L${id}`, weeks: "1", description: "", appliesTo: [], courses: [], weeklyPlan: [],
  mustKnow: terms.map((t) => ({ term: t, oneLiner: `${t} means…` })),
  quiz: { unlockCondition: "", passingScore: 70, questions: questions.map((q) => ({ id: q, type: "c", question: `${q}?`, hint: "h" })) },
})
const NOW = new Date("2026-11-29T10:00:00Z")
const GOOD = 3, AGAIN = 1, EASY = 4

test("buildCards: stable ids from term slugs and question ids, layer order", () => {
  const cards = buildCards([layer(2, ["RAG"], ["q1"]), layer(1, ["Tool calling", "LLM-as-judge"], [])])
  assert.deepEqual(cards.map((c) => c.id), ["t:1:tool-calling", "t:1:llm-as-judge", "t:2:rag", "q:2:q1"])
  assert.equal(cards[0].href, "/layers/1#term-1-tool-calling")
  assert.equal(cards[3].href, "/layers/2#quiz")
  assert.ok(cards.every((c) => CARD_ID.test(c.id)))
})

test("buildCards: every card in the real roadmap has a unique, valid id", () => {
  const layers = [1, 2, 3, 4, 5, 6, 7].map((n) => JSON.parse(readFileSync(new URL(`../data/roadmaps/ai-engineering/layer-${n}/layer.json`, import.meta.url))))
  const cards = buildCards(layers)
  // No card is dropped for a bad id: one card per term and per question.
  assert.equal(cards.length, layers.reduce((n, l) => n + (l.mustKnow?.length ?? 0) + l.quiz.questions.length, 0))
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length)
})

test("scheduleReview: Good moves a new card forward; Again counts a lapse once learned", () => {
  const a = scheduleReview(null, GOOD, NOW)
  assert.equal(a.reps, 1)
  assert.ok(Date.parse(a.due) > NOW.getTime())
  assert.equal(a.lastReview, NOW.toISOString())
  // Graduate it: Good, Good over the learning steps, then it sits in Review (state 2) days out.
  let s = a, t = NOW
  for (let i = 0; i < 3 && s.state !== 2; i++) { t = new Date(s.due); s = scheduleReview(s, GOOD, t) }
  assert.equal(s.state, 2)
  assert.ok(Date.parse(s.due) - t.getTime() >= 86400000)
  const lapsed = scheduleReview(s, AGAIN, new Date(s.due))
  assert.equal(lapsed.lapses, 1)
  assert.equal(lapsed.state, 3) // Relearning
})

test("scheduleReview: state round-trips through the stored row", () => {
  const a = scheduleReview(null, EASY, NOW)
  const b = scheduleReview(JSON.parse(JSON.stringify(a)), GOOD, new Date(a.due))
  assert.equal(b.reps, 2)
  assert.ok(Date.parse(b.due) > Date.parse(a.due))
})

test("previewIntervals and formatInterval", () => {
  const p = previewIntervals(null, NOW)
  assert.deepEqual(Object.keys(p).map(Number), [1, 2, 3, 4])
  assert.ok(p[1].endsWith("m"))
  assert.equal(formatInterval(30_000), "1m")
  assert.equal(formatInterval(3 * 3600_000), "3h")
  assert.equal(formatInterval(5 * 86400_000), "5d")
  assert.equal(formatInterval(90 * 86400_000), "3mo")
})

test("buildQueue: due first by how overdue, new cards only from open layers and capped", () => {
  const cards = buildCards([layer(1, ["a", "b", "c"], []), layer(2, Array.from({ length: 15 }, (_, i) => `n${i}`), [])])
  const past = (h) => ({ ...scheduleReview(null, GOOD, NOW), due: new Date(NOW.getTime() - h * 3600_000).toISOString() })
  const states = {
    "t:1:a": past(1),
    "t:1:b": past(5),
    "t:1:c": { ...scheduleReview(null, GOOD, NOW), due: "2026-12-01T00:00:00.000Z", state: 2 },
  }
  const q = buildQueue(cards, states, new Set([1, 2]), NOW)
  assert.deepEqual(q.due.map((c) => c.id), ["t:1:b", "t:1:a"])
  assert.equal(q.fresh.length, NEW_PER_SESSION)
  assert.equal(q.newAvailable, 15)
  assert.equal(q.learned, 1)
  assert.equal(q.nextDue, "2026-12-01T00:00:00.000Z")
  assert.equal(buildQueue(cards, states, new Set([1]), NOW).fresh.length, 0)
})

test("retrievalXp counts only learned cards; openLayersOf", () => {
  const cards = buildCards([layer(1, ["a", "b", "c"], [])])
  // t:1:gone is an old row for a renamed card: no XP.
  assert.equal(retrievalXp({ "t:1:a": { state: 2 }, "t:1:b": { state: 1 }, "t:1:c": { state: 2 }, "t:1:gone": { state: 2 } }, cards), 2 * REVIEW_XP)
  assert.deepEqual([...openLayersOf({ 1: { started: true }, 2: { coursesCompleted: ["c1"] }, 3: {} }, 4)].sort(), [1, 2, 4])
})
