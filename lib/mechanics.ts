// P6 learning mechanics (docs/plans/review-queue.md): weekly goal (LM-04), excellence (LM-06), XP (LM-07).
import { addDays, parseDateKey, getLayerStatus } from "./loader.ts"
import type { ActivityDay, Layer, LayerProgressEntry } from "@/types"

/** Active days a week that count as "on track". Fixed until there are settings. */
export const WEEKLY_GOAL = 4

/** Monday of the week that holds `day` ("YYYY-MM-DD", local). */
export function weekStart(day: string): string {
  const dow = parseDateKey(day).getDay() // 0 = Sunday
  return addDays(day, -((dow + 6) % 7))
}

export interface WeekStats {
  start: string
  activeDays: number
  goal: number
  met: boolean
  /** Weeks in a row that met the goal. The current week counts once met; until then it never breaks the run. */
  weekStreak: number
  /** Active days of each day this week, Monday first (false for days still to come). */
  days: { date: string; active: boolean; future: boolean }[]
}

/** LM-04: a forgiving streak. One quiet day doesn't reset anything; a week below the goal does. */
export function weekStats(activity: Record<string, ActivityDay>, today: string, goal = WEEKLY_GOAL): WeekStats {
  const active = (d: string) => (activity[d]?.total ?? 0) > 0
  const count = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => d <= today && active(d)).length
  const start = weekStart(today)
  const activeDays = count(start)
  const met = activeDays >= goal
  let weekStreak = met ? 1 : 0
  for (let w = addDays(start, -7); count(w) >= goal && weekStreak < 520; w = addDays(w, -7)) weekStreak++
  const days = Array.from({ length: 7 }, (_, i) => { const date = addDays(start, i); return { date, active: active(date), future: date > today } })
  return { start, activeDays, goal, met, weekStreak, days }
}

export const EXCELLENCE_QUIZ = 90

export interface Excellence { completed: boolean; quizOk: boolean; proofDone: boolean; excellent: boolean; quizScore: number | null; projects: { done: number; total: number } }

/**
 * LM-06: completion is the core items; excellence adds a quiz of 90%+ (the latest score) and every core
 * project unit built. A layer with no quiz questions or no core projects has nothing to prove there.
 */
export function layerExcellence(layer: Layer, layerProgress: Record<string, LayerProgressEntry>): Excellence {
  const lp = layerProgress[String(layer.id)]
  const done = new Set(lp?.coursesCompleted ?? [])
  // Core projects count as units: a pick group of projects is one unit, done when any member is.
  const units = new Map<string, string[]>()
  for (const c of layer.courses) {
    if (c.kind !== "project" || (c.track ?? "core") !== "core") continue
    const k = c.pickGroup ? `g:${c.pickGroup}` : c.id
    units.set(k, [...(units.get(k) ?? []), c.id])
  }
  const projects = { done: [...units.values()].filter((ids) => ids.some((id) => done.has(id))).length, total: units.size }
  const completed = getLayerStatus(layer, layerProgress) === "completed"
  const quizScore = lp?.quizScore ?? null
  const quizOk = layer.quiz.questions.length === 0 || (quizScore ?? 0) >= EXCELLENCE_QUIZ
  const proofDone = projects.done === projects.total
  return { completed, quizOk, proofDone, excellent: completed && quizOk && proofDone, quizScore, projects }
}

export const XP = { project: 100, optionalProject: 50, stage: 50, quizPoint: 1, excellence: 200 } as const

export interface XpBreakdown { total: number; projects: number; quizzes: number; stages: number; excellence: number; retrieval: number }

/**
 * LM-07: XP comes from work that proves learning (projects built, quiz scores, stages cleared, excellent
 * layers, review cards learned), never from opening items or clicking. `stagesCleared` comes from the quest map;
 * `retrieval` is `retrievalXp` from lib/reviews.ts.
 */
export function computeXp(layers: Layer[], layerProgress: Record<string, LayerProgressEntry>, stagesCleared: number, retrieval = 0): XpBreakdown {
  let projects = 0, quizzes = 0, excellence = 0
  for (const layer of layers) {
    const done = new Set(layerProgress[String(layer.id)]?.coursesCompleted ?? [])
    for (const c of layer.courses) if (c.kind === "project" && done.has(c.id)) projects += c.track === "optional" ? XP.optionalProject : XP.project
    quizzes += Math.round((layerProgress[String(layer.id)]?.quizScore ?? 0) * XP.quizPoint)
    if (layerExcellence(layer, layerProgress).excellent) excellence += XP.excellence
  }
  const stages = stagesCleared * XP.stage
  return { total: projects + quizzes + stages + excellence + retrieval, projects, quizzes, stages, excellence, retrieval }
}
