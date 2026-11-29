import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { reviews } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { badRequest, readBody, cardIdOf, ratingOf } from "@/lib/api-input"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { buildCards, scheduleReview, type ReviewState } from "@/lib/reviews"

// Card ids that exist in the roadmap, so junk ids never get a row.
let known: Set<string> | null = null
const knownCards = () => (known ??= new Set(buildCards(getRoadmapLayers("ai-engineering")).map((c) => c.id)))

/** LM-02: rate one card. FSRS runs here, on the server's clock, and the new schedule is stored and returned. */
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = session.user.id

  const body = await readBody(req)
  const cardId = cardIdOf(body?.cardId)
  const rating = ratingOf(body?.rating)
  if (!cardId || !rating) return badRequest("cardId and a rating from 1 to 4 are required")
  if (!knownCards().has(cardId)) return badRequest("unknown cardId")

  const id = `${userId}-${cardId}`
  const row = await db.select().from(reviews).where(eq(reviews.id, id)).then((r) => r[0])
  const prev: ReviewState | null = row ? {
    due: row.due, stability: row.stability, difficulty: row.difficulty, reps: row.reps, lapses: row.lapses,
    state: row.state, learningSteps: row.learningSteps, scheduledDays: row.scheduledDays, lastReview: row.lastReview,
  } : null
  const next = scheduleReview(prev, rating, new Date())

  await db.insert(reviews).values({ id, userId, cardId, ...next })
    .onConflictDoUpdate({ target: reviews.id, set: next })
  return NextResponse.json({ cardId, ...next })
}
