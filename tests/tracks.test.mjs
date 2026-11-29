// TR-01 track rules, and that the real tracks.json reads as intended.
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { pickTrack, isOptionalStage, layerOptionality } from "../lib/tracks.ts"

const file = JSON.parse(fs.readFileSync(new URL("../data/roadmaps/ai-engineering/tracks.json", import.meta.url), "utf8"))

test("pickTrack: known id, else the default", () => {
  assert.equal(pickTrack(file, "agentic").id, "agentic")
  assert.equal(pickTrack(file, "nope").id, "full")
  assert.equal(pickTrack(file, undefined).id, "full")
})

test("optional stages: whole layers and single stages; Full has none", () => {
  const applied = pickTrack(file, "applied")
  assert.equal(isOptionalStage(applied, 4, "beginner"), true)
  assert.equal(isOptionalStage(applied, 3, "beginner"), false)
  assert.equal(isOptionalStage(applied, 3, "advanced"), true)
  assert.equal(layerOptionality(applied, 4), "all")
  assert.equal(layerOptionality(applied, 3), "some")
  assert.equal(layerOptionality(applied, 1), "none")
  assert.equal(isOptionalStage(pickTrack(file, "full"), 4, "beginner"), false)
  assert.equal(isOptionalStage(null, 4, "beginner"), false)
})
