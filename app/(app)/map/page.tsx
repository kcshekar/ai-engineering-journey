import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import QuestMap from "@/components/QuestMap"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { getLayerProgressMap } from "@/lib/progress-data"
import { buildQuest } from "@/lib/quest"
import { getTrack, TRACKS } from "@/lib/track-server"
import { isOptionalStage } from "@/lib/tracks"
import { computeXp } from "@/lib/mechanics"
import { getReviewStates } from "@/lib/review-data"
import { buildCards, retrievalXp } from "@/lib/reviews"

export const metadata = { title: "Map" }

interface Props { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }

// UX-12: the roadmap as a quest map. `?stop=<id>` (UX-14) scrolls to and flashes that stop.
export default async function MapPage({ searchParams }: Props) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const { stop } = await searchParams
  const track = await getTrack()
  const layers = getRoadmapLayers("ai-engineering")
  const [lp, reviewStates] = await Promise.all([getLayerProgressMap(session.user.id), getReviewStates(session.user.id)])
  const quest = buildQuest(layers, lp, (l, s) => isOptionalStage(track, l, s))
  const xp = computeXp(layers, lp, quest.ranksEarned, retrievalXp(reviewStates, buildCards(layers))).total
  const flashStop = typeof stop === "string" && quest.stops.some((s) => s.id === stop) ? stop : undefined
  const tracks = TRACKS.tracks.map(({ id, label, description }) => ({ id, label, description }))
  return <QuestMap quest={quest} flashStop={flashStop} tracks={tracks} trackId={track.id} xp={xp} />
}
