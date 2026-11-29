// UX-12 quest map model (docs/plans/quest-map.md): one stop per layer stage, in order, with its state.
import { getStageProgress, getNextOpenItem, getLayerStatus, countDoneUnits, getRequiredCount } from "./loader.ts"
import { compressSlice } from "./slices.ts"
import type { Course, Layer, LayerProgressEntry, LayerStage, Stage, StageColor } from "@/types"

const STAGE_LABEL: Record<Stage, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" }
const DEFAULT_COLOR: Record<Stage, StageColor> = { beginner: "accent", intermediate: "cyan", advanced: "purple" }
export const FIRST_RANK = "Recruit"

export type StopState = "done" | "current" | "todo"

export interface QuestStop {
  id: string // "L3-beginner"
  layerId: number
  layerTitle: string
  stage: Stage
  stageLabel: string
  kicker: string
  rank: string
  color: StageColor
  checkpoint: string | null
  /** Learning items and projects of this stage, in display order. */
  items: { id: string; title: string; kind: Course["kind"] | null; optional: boolean; done: boolean }[]
  /** The stage's project ("boss" node), when the stage names one. */
  boss: { id: string; title: string; done: boolean; hours: number | null } | null
  required: number
  done: number
  state: StopState
  /** Not required in the chosen track: shown, but never "current" and not counted. */
  optional: boolean
  /** Compact id list for the focus slice link (UX-15). */
  slice: string
  /** First open core item of the stage, for "Continue". */
  next: { id: string; title: string } | null
}

export interface Quest {
  stops: QuestStop[]
  percent: number
  rank: string
  ranksEarned: number
  ranksTotal: number
  current: QuestStop | null
}

/**
 * Builds the map. A stop is done when every required unit of its stage is done (a stage with no
 * required units is done when all its items are ticked, or when the layer is completed). The first
 * stop that isn't done, and that the track requires, is "current". `isOptional` comes from the track (TR-01).
 */
export function buildQuest(
  layers: Layer[],
  layerProgress: Record<string, LayerProgressEntry>,
  isOptional: (layerId: number, stage: Stage) => boolean = () => false,
): Quest {
  const stops: QuestStop[] = []
  for (const layer of [...layers].sort((a, b) => a.id - b.id)) {
    const lp = layerProgress[String(layer.id)]
    const ticked = new Set(lp?.coursesCompleted ?? [])
    const layerDone = getLayerStatus(layer, layerProgress) === "completed"
    const progressByStage = new Map(getStageProgress(layer, lp?.coursesCompleted ?? []).map((p) => [p.stage, p]))
    const stageMeta = new Map<Stage, LayerStage>((layer.stages ?? []).map((s) => [s.stage, s]))
    const used = (["beginner", "intermediate", "advanced"] as Stage[]).filter((s) => layer.courses.some((c) => c.stage === s))
    for (const stage of used) {
      const meta = stageMeta.get(stage)
      const inStage = layer.courses.filter((c) => c.stage === stage).sort((a, b) => a.order - b.order)
      const prog = progressByStage.get(stage) ?? { done: 0, required: 0 }
      const bossItem = meta?.project ? layer.courses.find((c) => c.id === meta.project) : undefined
      const allTicked = inStage.length > 0 && inStage.every((c) => ticked.has(c.id))
      // A completed layer stays completed when core items are added later (decision 0001), so its stages do too.
      const isDone = layerDone || (prog.required > 0 ? prog.done === prog.required : allTicked)
      const next = getNextOpenItem({ ...layer, courses: inStage }, lp?.coursesCompleted ?? [])
      stops.push({
        id: `L${layer.id}-${stage}`,
        layerId: layer.id,
        layerTitle: layer.title,
        stage,
        stageLabel: STAGE_LABEL[stage],
        kicker: meta?.kicker ?? STAGE_LABEL[stage],
        rank: meta?.rank ?? `${layer.title}: ${STAGE_LABEL[stage]}`,
        color: meta?.color ?? DEFAULT_COLOR[stage],
        checkpoint: meta?.checkpoint ?? null,
        items: inStage.map((c) => ({ id: c.id, title: c.title, kind: c.kind ?? null, optional: c.track === "optional", done: ticked.has(c.id) })),
        boss: bossItem ? { id: bossItem.id, title: bossItem.title, done: ticked.has(bossItem.id), hours: bossItem.hours ?? null } : null,
        required: prog.required,
        done: prog.done,
        state: isDone ? "done" : "todo",
        optional: isOptional(layer.id, stage),
        slice: compressSlice(inStage.map((c) => c.id)),
        next: next ? { id: next.id, title: next.title } : null,
      })
    }
  }
  // A stage with no core items (only optional ones) is never "current" and earns no rank.
  const current = stops.find((s) => s.state !== "done" && !s.optional && s.required > 0) ?? null
  if (current) current.state = "current"

  const counted = stops.filter((s) => !s.optional && s.required > 0)
  const req = counted.reduce((n, s) => n + s.required, 0)
  const done = counted.reduce((n, s) => n + s.done, 0)
  const earned = counted.filter((s) => s.state === "done")
  return {
    stops,
    percent: req ? Math.round((done / req) * 100) : 0,
    rank: earned.length ? earned[earned.length - 1].rank : FIRST_RANK,
    ranksEarned: earned.length,
    ranksTotal: counted.length,
    current,
  }
}

/**
 * UX-13/14: progress of a focus slice with the map's rule. Core units count (a pick group once); a slice
 * with no core items is cleared when every item is ticked. `next` is the first open core unit, then the
 * first unticked optional item.
 */
export function sliceStatus(layer: Layer, sliceIds: string[], completedIds: string[]) {
  const ids = new Set(sliceIds)
  const sub = { ...layer, courses: layer.courses.filter((c) => ids.has(c.id)) }
  const ticked = new Set(completedIds)
  const required = getRequiredCount(sub)
  const nextCore = getNextOpenItem(sub, completedIds)
  const firstOpen = sub.courses.filter((c) => !ticked.has(c.id)).sort((a, b) => a.order - b.order)[0] ?? null
  return required > 0
    ? { done: countDoneUnits(sub, completedIds), total: required, cleared: nextCore === null, next: nextCore ?? firstOpen }
    : { done: sub.courses.filter((c) => ticked.has(c.id)).length, total: sub.courses.length, cleared: !firstOpen, next: firstOpen }
}
