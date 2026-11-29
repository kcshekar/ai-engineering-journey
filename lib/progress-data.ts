import { db } from "@/lib/db"
import { progress } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import type { LayerProgressEntry } from "@/types"

/** The learner's progress rows for a roadmap, keyed by layer id (server only). */
export async function getLayerProgressMap(userId: string, roadmapId = "ai-engineering"): Promise<Record<string, LayerProgressEntry>> {
  const rows = await db.select().from(progress).where(and(eq(progress.userId, userId), eq(progress.roadmapId, roadmapId)))
  const map: Record<string, LayerProgressEntry> = {}
  for (const row of rows) {
    map[String(row.layerId)] = {
      started: row.started ?? false,
      completed: row.completed ?? false,
      coursesCompleted: JSON.parse(row.coursesCompleted ?? "[]"),
      quizScore: row.quizScore ?? null,
      quizAttempts: row.quizAttempts ?? 0,
      startedDate: row.startedDate ?? null,
      completedDate: row.completedDate ?? null,
      deadline: row.deadline ?? null,
      courseTimelines: JSON.parse(row.courseTimelines ?? "{}"),
    }
  }
  return map
}
