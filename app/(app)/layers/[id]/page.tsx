import { notFound, redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { progress } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import LayerDetailClient from "@/components/LayerDetailClient"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { getCurrentWeekNum } from "@/lib/loader"
import type { LayerProgressEntry, RoadmapProgress } from "@/types"

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params
  const layer = getRoadmapLayers("ai-engineering").find((l) => l.id === parseInt(id))
  return { title: layer ? `Layer ${layer.id}: ${layer.title}` : "Layer not found" }
}

export default async function LayerDetailPage({ params, searchParams }: Props) {
  const { id } = await params
  // UX-01 deep link: /layers/N?item=<id> opens that item's drawer; an id from another layer is ignored.
  const { item } = await searchParams
  const layerId = parseInt(id)

  const allLayers = getRoadmapLayers("ai-engineering")
  const layer = allLayers.find((l) => l.id === layerId)
  if (!layer) notFound()

  const session = await auth()
  if (!session?.user?.id) {
    redirect("/login")
  }
  const userId  = session.user.id

  const progressRows = await db.select().from(progress).where(
    and(eq(progress.userId, userId), eq(progress.roadmapId, "ai-engineering"))
  )

  const layerProgressMap: Record<string, LayerProgressEntry> = {}
  for (const row of progressRows) {
    layerProgressMap[String(row.layerId)] = {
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

  const initialProgress: RoadmapProgress = {
    userId,
    roadmapId: "ai-engineering",
    overallProgress: 0,
    currentLayer: layerId,
    currentWeek: getCurrentWeekNum(layer, layerProgressMap[String(layerId)]),
    layerProgress: layerProgressMap,
    weeklyCheckins: [],
    totalHoursSpent: 0,
  }

  const initialItemId = typeof item === "string" && layer.courses.some((c) => c.id === item) ? item : undefined

  return <LayerDetailClient key={`${layer.id}-${initialItemId ?? ""}`} layer={layer} initialProgress={initialProgress} itemIndex={allLayers.flatMap((l) => l.courses.map((c) => ({ id: c.id, title: c.title, layerId: l.id })))} initialItemId={initialItemId} />
}
