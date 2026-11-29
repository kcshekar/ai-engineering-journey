// TR-03: the job-skill matrix. A skill counts as "proven" when a project that teaches it is built,
// "learned" when only courses or docs with it are done. Rows are the skills that projects prove.
import { isOptionalStage, type Track } from "./tracks.ts"
import type { Layer, LayerProgressEntry } from "@/types"

export type SkillStatus = "proven" | "learned" | "todo"

export interface SkillRow {
  skill: string
  status: SkillStatus
  projects: { id: string; title: string; layerId: number; done: boolean; keep: string[] }[]
  /** Done non-project items that teach the skill. */
  learnedFrom: number
  /** Tracks (ids) where at least one of its projects is in a required stage. */
  requiredIn: string[]
}

export function buildSkillMatrix(layers: Layer[], layerProgress: Record<string, LayerProgressEntry>, tracks: Track[]): SkillRow[] {
  const rows = new Map<string, SkillRow>()
  const key = (s: string) => s.trim().toLowerCase()
  const sorted = [...layers].sort((a, b) => a.id - b.id)
  for (const layer of sorted) {
    const done = new Set(layerProgress[String(layer.id)]?.coursesCompleted ?? [])
    for (const c of [...layer.courses].sort((a, b) => a.order - b.order)) {
      if (c.kind !== "project") continue
      for (const s of c.skills ?? []) {
        const row = rows.get(key(s)) ?? { skill: s, status: "todo" as SkillStatus, projects: [], learnedFrom: 0, requiredIn: [] }
        row.projects.push({ id: c.id, title: c.title, layerId: layer.id, done: done.has(c.id), keep: c.keep ?? [] })
        for (const t of tracks) {
          const required = (c.track ?? "core") === "core" && !(c.stage && isOptionalStage(t, layer.id, c.stage))
          if (required && !row.requiredIn.includes(t.id)) row.requiredIn.push(t.id)
        }
        rows.set(key(s), row)
      }
    }
  }
  for (const layer of sorted) {
    const done = new Set(layerProgress[String(layer.id)]?.coursesCompleted ?? [])
    for (const c of layer.courses) {
      if (c.kind === "project" || !done.has(c.id)) continue
      for (const s of c.skills ?? []) { const row = rows.get(key(s)); if (row) row.learnedFrom++ }
    }
  }
  for (const row of rows.values()) row.status = row.projects.some((p) => p.done) ? "proven" : row.learnedFrom > 0 ? "learned" : "todo"
  const order: Record<SkillStatus, number> = { proven: 0, learned: 1, todo: 2 }
  return [...rows.values()].sort((a, b) => order[a.status] - order[b.status] || a.projects[0].layerId - b.projects[0].layerId || a.skill.localeCompare(b.skill))
}
