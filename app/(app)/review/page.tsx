import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import ReviewSession from "@/components/ReviewSession"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { getLayerProgressMap } from "@/lib/progress-data"
import { getReviewStates } from "@/lib/review-data"
import { buildCards, buildQueue, formatInterval, openLayersOf } from "@/lib/reviews"
import { buildQuest } from "@/lib/quest"
import { getEffectiveCurrentLayer } from "@/lib/loader"
import { getTrack } from "@/lib/track-server"
import { isOptionalStage } from "@/lib/tracks"

export const metadata = { title: "Review" }

// LM-01/LM-02: the spaced review queue (due cards first, then up to 10 new ones from layers you've started).
export default async function ReviewPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const userId = session.user.id
  const layers = getRoadmapLayers("ai-engineering")
  const [lp, states, track] = await Promise.all([getLayerProgressMap(userId), getReviewStates(userId), getTrack()])
  const quest = buildQuest(layers, lp, (l, s) => isOptionalStage(track, l, s))
  const cards = buildCards(layers)
  const now = new Date()
  const q = buildQueue(cards, states, openLayersOf(lp, quest.current?.layerId ?? getEffectiveCurrentLayer(layers, lp).id), now)
  const sessionCards = [...q.due, ...q.fresh]
  const shownStates = Object.fromEntries(sessionCards.filter((c) => states[c.id]).map((c) => [c.id, states[c.id]]))
  return (
    // Keyed on the render time, so router.refresh() ("Another 10 new cards") starts a fresh session.
    <ReviewSession key={now.toISOString()} cards={sessionCards} states={shownStates} dueCount={q.due.length} newCount={q.fresh.length} newAvailable={q.newAvailable}
      learned={q.learned} total={cards.length} nextDueIn={q.nextDue ? formatInterval(Date.parse(q.nextDue) - now.getTime()) : null} />
  )
}
