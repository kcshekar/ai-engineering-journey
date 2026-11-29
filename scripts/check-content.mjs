#!/usr/bin/env node
// Content check for data/roadmaps/<id>/layer-N/{layer,planning}.json (decision 0001).
// Usage: node scripts/check-content.mjs [roadmapsDir]   (default: data/roadmaps)
// Exits 1 and lists every problem if any check fails.
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const KINDS = ["course", "video", "article", "docs", "book", "repo", "project"]
const PRICES = ["free", "freemium", "paid"]
const TRACKS = ["core", "optional"]
const STAGES = ["beginner", "intermediate", "advanced"]
const QUIZ_STAGES = ["pre", "check", "post"]
const STAGE_COLORS = ["accent", "cyan", "amber", "rose", "purple"]
// Same idea as AI Engineering from Scratch's check_quiz_bias.py: a question is
// guessable when the correct option is strictly longest and this much longer.
const LENGTH_RATIO = 1.25
const MAX_LENGTH_BIASED_SHARE = 0.5
const MIN_QUESTIONS_FOR_BIAS = 4

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const root = path.resolve(process.argv[2] ?? path.join(repoRoot, "data", "roadmaps"))
const errors = []
let layerCount = 0
let itemCount = 0
let mcqCount = 0

const isStr = (v) => typeof v === "string" && v.trim() !== ""
const isStrArray = (v) => Array.isArray(v) && v.every(isStr)
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v)
// A real calendar day in "YYYY-MM-DD" form.
const isDateKey = (v) => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

// Returns the list, or [] with an error when the field is present but not a list.
function list(value, where, field) {
  if (value === undefined) return []
  if (Array.isArray(value)) return value
  errors.push(`${where}: ${field} must be a list`)
  return []
}

function readJson(file, where) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"))
  } catch (e) {
    errors.push(`${where}: cannot read ${path.basename(file)} (${e.message})`)
    return null
  }
}

function checkEnum(value, allowed, where, field) {
  if (value !== undefined && !allowed.includes(value)) {
    errors.push(`${where}: ${field} "${value}" is not one of ${allowed.join(", ")}`)
  }
}

function checkItem(item, where, pickGroupIds) {
  if (!isStr(item.id)) errors.push(`${where}: item has no id`)
  if (!isStr(item.title)) errors.push(`${where}: item has no title`)
  checkEnum(item.kind, KINDS, where, "kind")
  checkEnum(item.price, PRICES, where, "price")
  checkEnum(item.track, TRACKS, where, "track")
  checkEnum(item.stage, STAGES, where, "stage")
  if (item.recommended !== undefined && typeof item.recommended !== "boolean") {
    errors.push(`${where}: recommended must be true or false`)
  }
  if (item.hours !== undefined && !(typeof item.hours === "number" && item.hours > 0)) {
    errors.push(`${where}: hours must be a number above 0`)
  }
  if (item.pickGroup !== undefined && !pickGroupIds.has(item.pickGroup)) {
    errors.push(`${where}: pickGroup "${item.pickGroup}" is not in this layer's pickGroups`)
  }
  // UX-18: "pick this if / skip if" only makes sense when there is a choice to make.
  for (const field of ["pickIf", "skipIf"]) {
    if (item[field] === undefined) continue
    if (!isStrArray(item[field]) || !item[field].length) errors.push(`${where}: ${field} must be a non-empty list of strings`)
    if (!item.pickGroup) errors.push(`${where}: ${field} is only for items in a pick group`)
  }
  for (const field of ["prereqs", "skills", "keep"]) {
    if (item[field] !== undefined && !isStrArray(item[field])) {
      errors.push(`${where}: ${field} must be a list of strings`)
    }
  }
  if (item.lastChecked !== undefined && !isDateKey(item.lastChecked)) {
    errors.push(`${where}: lastChecked must be a date like 2026-11-25`)
  }
  if (item.versions !== undefined) {
    if (!isObj(item.versions) || !Object.keys(item.versions).length || !Object.entries(item.versions).every(([k, v]) => isStr(k) && isStr(v))) {
      errors.push(`${where}: versions must map package names to version strings`)
    } else if (item.lastChecked === undefined) {
      errors.push(`${where}: versions need a lastChecked date`)
    }
  }
  const pc = item.pythonChallenge
  if (pc) {
    if (pc.tests !== undefined && !isStr(pc.tests)) errors.push(`${where}: pythonChallenge.tests must be Python code`)
    if (pc.hints !== undefined && !isStrArray(pc.hints)) errors.push(`${where}: pythonChallenge.hints must be a list of strings`)
  }
}

// TR-01: tracks.json is optional. Each track marks whole layers ("all") or some stages optional.
function checkTracks(file, where, stagesByLayer) {
  if (!fs.existsSync(file)) return
  const data = readJson(file, where)
  if (!isObj(data)) { if (data !== null) errors.push(`${where}: must hold an object`); return }
  const ids = new Set()
  for (const t of list(data.tracks, where, "tracks")) {
    if (!isObj(t) || !isStr(t.id) || !isStr(t.label) || !isStr(t.description)) { errors.push(`${where}: each track needs an id, a label and a description`); continue }
    const tw = `${where} track ${t.id}`
    if (ids.has(t.id)) errors.push(`${tw}: listed twice`)
    ids.add(t.id)
    if (!isObj(t.optional)) { errors.push(`${tw}: optional must map layer ids to "all" or a list of stages`); continue }
    for (const [layerId, v] of Object.entries(t.optional)) {
      const used = stagesByLayer.get(Number(layerId))
      if (!used) { errors.push(`${tw}: layer ${layerId} does not exist`); continue }
      if (v === "all") continue
      if (!Array.isArray(v) || !v.length) { errors.push(`${tw}: layer ${layerId} must be "all" or a list of stages`); continue }
      for (const s of v) {
        if (!STAGES.includes(s)) errors.push(`${tw}: layer ${layerId} stage "${s}" is not one of ${STAGES.join(", ")}`)
        else if (!used.has(s)) errors.push(`${tw}: layer ${layerId} has no ${s} items`)
      }
    }
  }
  if (!isStr(data.default) || !ids.has(data.default)) errors.push(`${where}: default must be one of the track ids`)
}

// Stage metadata (TR-02): one entry per item stage the layer uses; the project must prove that stage.
function checkStages(value, courses, where) {
  const seen = new Set()
  const used = new Set(courses.filter(isObj).map((c) => c.stage).filter(Boolean))
  for (const s of list(value, where, "stages")) {
    if (!isObj(s)) {
      errors.push(`${where}: each stage must be an object`)
      continue
    }
    const sw = `${where} stage ${s.stage ?? "(no stage)"}`
    if (!STAGES.includes(s.stage)) {
      errors.push(`${sw}: stage must be one of ${STAGES.join(", ")}`)
      continue
    }
    if (seen.has(s.stage)) errors.push(`${sw}: listed twice`)
    seen.add(s.stage)
    if (!used.has(s.stage)) errors.push(`${sw}: no item in this layer has this stage`)
    for (const field of ["kicker", "rank", "checkpoint"]) {
      if (!isStr(s[field])) errors.push(`${sw}: needs a ${field}`)
    }
    if (!STAGE_COLORS.includes(s.color)) errors.push(`${sw}: color must be one of ${STAGE_COLORS.join(", ")}`)
    if (s.project !== undefined) {
      const p = courses.find((c) => isObj(c) && c.id === s.project)
      if (!p) errors.push(`${sw}: project "${s.project}" is not in this layer`)
      else if (p.kind !== "project") errors.push(`${sw}: project "${s.project}" is not a project item`)
      else if (p.stage !== s.stage) errors.push(`${sw}: project "${s.project}" belongs to stage ${p.stage ?? "(none)"}`)
    }
  }
}

function checkQuiz(quiz, where) {
  if (!quiz) return []
  const mcqs = []
  const ids = new Set()
  for (const q of list(quiz.questions, where, "quiz.questions")) {
    if (!isObj(q)) {
      errors.push(`${where}: each quiz question must be an object`)
      continue
    }
    const qw = `${where} quiz ${q.id ?? "(no id)"}`
    if (!isStr(q.id)) errors.push(`${qw}: question has no id`)
    else if (ids.has(q.id)) errors.push(`${qw}: duplicate question id`)
    else ids.add(q.id)
    checkEnum(q.stage, QUIZ_STAGES, qw, "stage")
    const hasMcqField = ["options", "correct", "explanation"].some((f) => q[f] !== undefined)
    if (!hasMcqField) continue
    if (!isStrArray(q.options) || q.options.length < 2) {
      errors.push(`${qw}: options must list at least 2 answers`)
      continue
    }
    if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length) {
      errors.push(`${qw}: correct must be an index from 0 to ${q.options.length - 1}`)
      continue
    }
    if (!isStr(q.explanation)) errors.push(`${qw}: an auto-scored question needs an explanation`)
    mcqs.push({ where: qw, options: q.options, correct: q.correct })
  }
  return mcqs
}

function checkQuizBias(mcqs, where) {
  if (mcqs.length < MIN_QUESTIONS_FOR_BIAS) return
  const positions = new Set(mcqs.map((q) => q.correct))
  if (positions.size === 1) {
    errors.push(`${where}: every auto-scored answer is option ${[...positions][0] + 1}; spread the correct position`)
  }
  const biased = mcqs.filter(({ options, correct }) => {
    const right = options[correct].length
    const longestOther = Math.max(...options.filter((_, i) => i !== correct).map((o) => o.length))
    return right > longestOther && right >= LENGTH_RATIO * longestOther
  })
  if (biased.length / mcqs.length > MAX_LENGTH_BIASED_SHARE) {
    errors.push(
      `${where}: ${biased.length} of ${mcqs.length} auto-scored answers are clearly the longest option; ` +
        `shorten them or lengthen distractors (${biased.map((b) => b.where.split(" quiz ")[1]).join(", ")})`
    )
  }
}

if (!fs.existsSync(root)) {
  console.error(`check-content: ${root} does not exist`)
  process.exit(1)
}

for (const roadmap of fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())) {
  const roadmapDir = path.join(root, roadmap.name)
  const layerDirs = fs
    .readdirSync(roadmapDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^layer-\d+$/.test(e.name))
  const allIds = new Map()
  const stagesByLayer = new Map() // layer id → stages its items use (for tracks.json)
  const prereqRefs = []
  const roadmapMcqs = []
  let layersWithMcqs = 0

  for (const dir of layerDirs) {
    const where = `${roadmap.name}/${dir.name}`
    const layer = readJson(path.join(roadmapDir, dir.name, "layer.json"), where)
    const planning = readJson(path.join(roadmapDir, dir.name, "planning.json"), where)
    if (!isObj(layer)) {
      if (layer !== null) errors.push(`${where}: layer.json must hold an object`)
      continue
    }
    layerCount++

    const folderNum = Number(dir.name.split("-")[1])
    if (layer.id !== folderNum) errors.push(`${where}: layer id ${layer.id} does not match the folder number ${folderNum}`)

    const pickGroupIds = new Set()
    const courses = list(layer.courses, where, "courses")
    for (const g of list(layer.pickGroups, where, "pickGroups")) {
      if (!isObj(g) || !isStr(g.id) || !isStr(g.label)) errors.push(`${where}: each pickGroup needs an id and a label`)
      else if (pickGroupIds.has(g.id)) errors.push(`${where}: duplicate pickGroup id "${g.id}"`)
      else pickGroupIds.add(g.id)
    }
    for (const t of list(layer.mustKnow, where, "mustKnow")) {
      if (!isObj(t) || !isStr(t.term) || !isStr(t.oneLiner)) errors.push(`${where}: each mustKnow entry needs a term and a oneLiner`)
    }
    if (layer.stageGoals) {
      for (const k of Object.keys(layer.stageGoals)) checkEnum(k, STAGES, where, "stageGoals key")
    }
    if (layer.outcomes !== undefined && !isStrArray(layer.outcomes)) errors.push(`${where}: outcomes must be a list of strings`)
    if (layer.portfolioProof && (!isStr(layer.portfolioProof.title) || !isStrArray(layer.portfolioProof.evidence))) {
      errors.push(`${where}: portfolioProof needs a title and a list of evidence`)
    }

    const layerIds = new Set()
    for (const item of courses) {
      itemCount++
      if (!isObj(item)) {
        errors.push(`${where}: each item in courses must be an object`)
        continue
      }
      const iw = `${where} item ${item.id ?? "(no id)"}`
      checkItem(item, iw, pickGroupIds)
      if (!isStr(item.id)) continue
      if (allIds.has(item.id)) errors.push(`${iw}: id is already used in ${allIds.get(item.id)}`)
      else allIds.set(item.id, where)
      layerIds.add(item.id)
      if (isStrArray(item.prereqs)) for (const p of item.prereqs) prereqRefs.push({ iw, p })
    }

    for (const g of pickGroupIds) {
      const members = courses.filter((c) => isObj(c) && c.pickGroup === g)
      if (!members.length) errors.push(`${where}: pickGroup "${g}" has no items`)
      // The layer page shows a pick group as one card inside one stage section.
      if (new Set(members.map((c) => c.stage)).size > 1) errors.push(`${where}: pickGroup "${g}" members must share one stage`)
      if (members.some((c) => (c.track ?? "core") !== "core")) errors.push(`${where}: pickGroup "${g}" members must all be core (optional items are not grouped on the page)`)
      if (new Set(members.map((c) => c.kind === "project")).size > 1) errors.push(`${where}: pickGroup "${g}" cannot mix projects with other items`)
    }
    stagesByLayer.set(layer.id, new Set(courses.filter((c) => isObj(c) && STAGES.includes(c.stage)).map((c) => c.stage)))
    checkStages(layer.stages, courses, where)
    // getStageProgress (the stage bar on the layers page) counts only staged items, so a core item needs a stage.
    for (const c of courses) {
      if (isObj(c) && (c.track ?? "core") === "core" && c.stage === undefined) errors.push(`${where} item ${c.id}: a core item needs a stage`)
    }
    // lib/loader.ts never completes a layer with no core item, so its quiz would never unlock.
    if (!courses.some((c) => isObj(c) && (c.track ?? "core") === "core")) {
      errors.push(`${where}: layer needs at least one core item, or it can never be completed`)
    }

    const weeks = isObj(planning) ? list(planning.weeklyPlan, `${where} planning`, "weeklyPlan") : []
    for (const week of weeks) {
      if (!isObj(week)) {
        errors.push(`${where} planning: each week must be an object`)
        continue
      }
      for (const id of list(week.courses, `${where} planning week ${week.week}`, "courses")) {
        if (!layerIds.has(id)) errors.push(`${where} planning week ${week.week}: course "${id}" is not in this layer`)
      }
    }

    const mcqs = checkQuiz(layer.quiz, where)
    mcqCount += mcqs.length
    roadmapMcqs.push(...mcqs)
    if (mcqs.length) layersWithMcqs++
    checkQuizBias(mcqs, `${where} quiz`)
  }

  for (const { iw, p } of prereqRefs) {
    if (!allIds.has(p)) errors.push(`${iw}: prereq "${p}" does not exist in this roadmap`)
  }
  // Across layers, so a pattern spread thinly over several layers is still caught.
  if (layersWithMcqs > 1) checkQuizBias(roadmapMcqs, `${roadmap.name} quizzes overall`)
  checkTracks(path.join(roadmapDir, "tracks.json"), `${roadmap.name}/tracks.json`, stagesByLayer)
}

if (errors.length) {
  console.error(`check-content: ${errors.length} problem(s)`)
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}
console.log(`check-content: ok (${layerCount} layers, ${itemCount} items, ${mcqCount} auto-scored questions)`)
