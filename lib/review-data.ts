import { db } from "@/lib/db"
import { reviews } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import type { ReviewState } from "@/lib/reviews"

/** The learner's stored review schedules, keyed by card id (server only). */
export async function getReviewStates(userId: string): Promise<Record<string, ReviewState>> {
  const rows = await db.select().from(reviews).where(eq(reviews.userId, userId))
  const map: Record<string, ReviewState> = {}
  for (const r of rows) {
    map[r.cardId] = {
      due: r.due, stability: r.stability, difficulty: r.difficulty, reps: r.reps, lapses: r.lapses,
      state: r.state, learningSteps: r.learningSteps, scheduledDays: r.scheduledDays, lastReview: r.lastReview,
    }
  }
  return map
}
