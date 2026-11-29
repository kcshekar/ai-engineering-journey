// UX-15 slice helpers.
import { test } from "node:test"
import assert from "node:assert/strict"
import { parseSlice, compressSlice, slicePosition, MAX_RANGE, MAX_IDS } from "../lib/slices.ts"

test("parse: ranges expand, ids sort and dedupe, junk is skipped", () => {
  assert.deepEqual(parseSlice("c309, c301-c303,c302"), ["c301", "c302", "c303", "c309"])
  assert.deepEqual(parseSlice("c304-c302"), ["c302", "c303", "c304"])
  assert.deepEqual(parseSlice("c301-303"), ["c301", "c302", "c303"])
  assert.deepEqual(parseSlice("{c101,[c102]}"), ["c101", "c102"])
  assert.deepEqual(parseSlice("c1-d3,,<script>,c7,a-b"), ["c7"])
  assert.deepEqual(parseSlice("intro,c7"), ["c7", "intro"])
  assert.deepEqual(parseSlice(""), [])
  assert.deepEqual(parseSlice(null), [])
})

test("parse: a range wider than the cap is dropped", () => {
  assert.deepEqual(parseSlice(`c1-c${MAX_RANGE + 2}`), [])
  assert.equal(parseSlice(`c1-c${MAX_RANGE + 1}`).length, MAX_RANGE + 1)
})

test("compress: back to ranges; parse(compress(x)) round-trips", () => {
  assert.equal(compressSlice(["c309", "c301", "c302", "c303", "c301"]), "c301-c303,c309")
  assert.equal(compressSlice(["c101", "c201"]), "c101,c201")
  assert.equal(compressSlice(["p", "a"]), "a,p")
  const ids = ["c101", "c102", "c105", "c201", "c202", "c203"]
  assert.deepEqual(parseSlice(compressSlice(ids)), ids)
})

test("position: N of M with prev and next", () => {
  assert.deepEqual(slicePosition(["a1", "a2", "a3"], "a2"), { index: 2, total: 3, prev: "a1", next: "a3" })
  assert.deepEqual(slicePosition(["a1"], "a1"), { index: 1, total: 1, prev: null, next: null })
  assert.equal(slicePosition(["a1"], "zz"), null)
})

test("parse: the total is capped, and 'a-b-c' is skipped", () => {
  const many = Array.from({ length: 10 }, (_, i) => `x${"abcdefghij"[i]}1-x${"abcdefghij"[i]}500`).join(",")
  assert.equal(parseSlice(many).length, MAX_IDS)
  assert.deepEqual(parseSlice("c1-c2-c3,c9"), ["c9"])
})
