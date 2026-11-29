// UX-10 command palette index and ranking.
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { buildSearchIndex, searchPalette } from "../lib/search-index.ts"

const item = (id, title, extra = {}) => ({ id, title, platform: "Docs", url: "", cost: "", duration: "", order: 1, why: "", ...extra })
const layers = [{ id: 3, title: "Agents", description: "agent loop", appliesTo: [], weeks: "1", weeklyPlan: [], quiz: { questions: [] },
  courses: [item("c301", "Function calling"), item("c309", "LangGraph", { order: 2 })], mustKnow: [{ term: "Agent loop", oneLiner: "think act observe" }] }]

test("index: pages, layers, items (with deep links) and terms", () => {
  const idx = buildSearchIndex(layers)
  assert.ok(idx.some((e) => e.kind === "page" && e.href === "/map"))
  assert.deepEqual(idx.find((e) => e.kind === "item" && e.itemId === "c309"), { kind: "item", title: "LangGraph", sub: "Layer 3 · Docs", href: "/layers/3?item=c309", itemId: "c309" })
  assert.equal(idx.find((e) => e.kind === "term").href, "/layers/3#term-3-agent-loop")
})

test("search: all words must match; title prefix first; empty query shows pages", () => {
  const idx = buildSearchIndex(layers)
  assert.deepEqual(searchPalette(idx, "lang").map((e) => e.title), ["LangGraph"])
  assert.equal(searchPalette(idx, "agent")[0].title, "Agent loop")
  assert.deepEqual(searchPalette(idx, "agent zzz"), [])
  assert.ok(searchPalette(idx, "").every((e) => e.kind === "page"))
})

test("index: every href is unique (they are the palette's React keys)", () => {
  const real = JSON.parse(fs.readFileSync(new URL("../data/roadmaps/ai-engineering/layer-3/layer.json", import.meta.url), "utf8"))
  const hrefs = buildSearchIndex([real]).map((e) => e.href)
  assert.equal(new Set(hrefs).size, hrefs.length)
})
