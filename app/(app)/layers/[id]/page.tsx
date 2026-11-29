import { notFound, redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { progress } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import LayerDetailClient from "@/components/LayerDetailClient"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { getCurrentWeekNum } from "@/lib/loader"
import { parseSlice } from "@/lib/slices"
import { getTrack } from "@/lib/track-server"
import { isOptionalStage } from "@/lib/tracks"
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
  const { item, tab, items, stop } = await searchParams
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

  // UX-13/15 focus slice: `?items=c301-c304&stop=L3-beginner`. Only ids of this layer count; the stop must be one of its stages.
  // Shown and stepped through in the layer's own order (`order`), not id order.
  const orderOf = new Map(layer.courses.map((c) => [c.id, c.order]))
  const focusIds = typeof items === "string"
    ? parseSlice(items).filter((id) => orderOf.has(id)).sort((a, b) => orderOf.get(a)! - orderOf.get(b)!)
    : []
  const stopMatch = typeof stop === "string" ? /^L(\d+)-(beginner|intermediate|advanced)$/.exec(stop) : null
  const stopId = stopMatch && +stopMatch[1] === layer.id ? stop as string : undefined
  const stageMeta = stopMatch ? layer.stages?.find((s) => s.stage === stopMatch[2]) : undefined
  const focus = focusIds.length
    ? { ids: focusIds, stopId, label: stopMatch && stopId ? `Layer ${layer.id} · ${stopMatch[2][0].toUpperCase()}${stopMatch[2].slice(1)}${stageMeta ? `: ${stageMeta.kicker}` : ""}` : `${focusIds.length} chosen items` }
    : undefined

  const track = await getTrack()
  const trackOptional = { label: track.label, stages: (["beginner", "intermediate", "advanced"] as const).filter((s) => isOptionalStage(track, layer.id, s)) }

  return <LayerDetailClient trackOptional={trackOptional.stages.length ? trackOptional : undefined} key={`${layer.id}-${initialItemId ?? ""}-${focusIds.join(",")}`} focus={focus} layer={layer} initialProgress={initialProgress} itemIndex={allLayers.flatMap((l) => l.courses.map((c) => ({ id: c.id, title: c.title, layerId: l.id })))} initialItemId={initialItemId} initialTab={typeof tab === "string" && ["about", "notes", "code", "challenge"].includes(tab) ? tab : undefined} />
}
