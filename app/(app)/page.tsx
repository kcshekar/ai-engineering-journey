import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { progress, activity, courseMeta } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import DashboardClient from "@/components/DashboardClient"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { getEffectiveCurrentLayer, getCurrentWeekNum, getResumeItem, localDateKey } from "@/lib/loader"
import { buildQuest } from "@/lib/quest"
import { getTrack, TRACKS } from "@/lib/track-server"
import { isOptionalStage, layerOptionality } from "@/lib/tracks"
import { computeXp, layerExcellence } from "@/lib/mechanics"
import { getReviewStates } from "@/lib/review-data"
import { buildCards, buildQueue, openLayersOf, retrievalXp } from "@/lib/reviews"
import metaData from "@/data/roadmaps/ai-engineering/meta.json"
import type { LayerProgressEntry, ActivityDay, RoadmapData, RoadmapMeta } from "@/types"

export const metadata = { title: "Dashboard" }

export default async function DashboardPage() {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/login")
  }
  const userId  = session.user.id

  const [progressRows, activityRows, engagedRows, reviewStates] = await Promise.all([
    db.select().from(progress).where(
      and(eq(progress.userId, userId), eq(progress.roadmapId, "ai-engineering"))
    ),
    db.select().from(activity).where(eq(activity.userId, userId)),
    db.select({ courseId: courseMeta.courseId, lastEngaged: courseMeta.lastEngaged })
      .from(courseMeta).where(eq(courseMeta.userId, userId)),
    getReviewStates(userId),
  ])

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

  const activityMap: Record<string, ActivityDay> = {}
  for (const row of activityRows) {
    activityMap[row.date] = {
      total: row.total ?? 0,
      view: row.viewCount ?? 0,
      notes: row.notesCount ?? 0,
      code: row.codeCount ?? 0,
      complete: row.completeCount ?? 0,
    }
  }

  const layers = getRoadmapLayers("ai-engineering")
  // TR-01: the track decides which stages count; the current layer is the one holding the next required stop.
  const track = await getTrack()
  const quest = buildQuest(layers, layerProgressMap, (l, s) => isOptionalStage(track, l, s))
  const effectiveCurrentLayer = layers.find((l) => l.id === quest.current?.layerId) ?? getEffectiveCurrentLayer(layers, layerProgressMap)
  const currentWeek = getCurrentWeekNum(effectiveCurrentLayer, layerProgressMap[String(effectiveCurrentLayer.id)])

  const roadmap: RoadmapData = {
    meta: metaData as RoadmapMeta,
    layers,
    progress: {
      userId,
      roadmapId: "ai-engineering",
      overallProgress: 0,
      currentLayer: effectiveCurrentLayer.id,
      currentWeek,
      layerProgress: layerProgressMap,
      weeklyCheckins: [],
      totalHoursSpent: 0,
    },
  }

  // lastEngaged is the server's (UTC) day, so the resume window is measured on the server's day too.
  let resume = getResumeItem(layers, layerProgressMap, engagedRows, localDateKey())
  // With a track, "Up next" comes from the next required stop, so it never points into an optional stage.
  if (resume?.reason !== "recent") {
    const next = quest.current?.next && layers.find((l) => l.id === quest.current!.layerId)?.courses.find((c) => c.id === quest.current!.next!.id)
    const cur = quest.current
    const fallback = !next && cur ? layers.find((l) => l.id === cur.layerId)?.courses.find((c) => c.id === cur.items.find((i) => !i.done)?.id) : undefined
    const pick = next || fallback
    resume = pick && cur ? { layerId: cur.layerId, item: pick, reason: "next", lastEngaged: null } : null
  }

  const trackInfo = {
    tracks: TRACKS.tracks.map(({ id, label, description }) => ({ id, label, description })),
    current: track.id,
    percent: quest.percent,
    xp: computeXp(layers, layerProgressMap, quest.ranksEarned, retrievalXp(reviewStates, buildCards(layers))).total,
    rank: quest.rank,
    excellent: layers.filter((l) => layerExcellence(l, layerProgressMap).excellent).length,
    optionality: Object.fromEntries(layers.map((l) => [l.id, layerOptionality(track, l.id)])),
    // A narrower track can be finished while the roadmap isn't: the hero says so instead of "every core item is ticked".
    trackDone: !quest.current && track.id !== TRACKS.default ? track.label : undefined,
  }

  // LM-02: the review queue's due badge.
  const rq = buildQueue(buildCards(layers), reviewStates, openLayersOf(layerProgressMap, effectiveCurrentLayer.id), new Date())
  const reviewInfo = { due: rq.due.length, fresh: rq.fresh.length }

  return <DashboardClient initialRoadmap={roadmap} initialActivityMap={activityMap} resume={resume} trackInfo={trackInfo} reviewInfo={reviewInfo} />
}
