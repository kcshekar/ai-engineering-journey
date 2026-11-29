// LM-01/LM-02: the spaced review queue. Cards come from the roadmap JSON (Must-know terms and quiz
// questions); their schedule comes from FSRS (ts-fsrs) and lives in the `reviews` table, one row per card.
import { fsrs, createEmptyCard, Rating, State, type Card, type Grade } from "ts-fsrs"
import type { Layer } from "@/types"
import { termAnchor } from "./search-index.ts"

/** New cards offered per session, so a fresh layer never opens with a wall of 20 cards. */
export const NEW_PER_SESSION = 10
/** XP for each card you have learned (FSRS state "Review"): retrieval proven, not clicks. */
export const REVIEW_XP = 5

export type ReviewKind = "term" | "quiz"

export interface ReviewCard {
  id: string
  kind: ReviewKind
  layerId: number
  /** The prompt: a term to explain, or a question. */
  front: string
  /** Revealed after recall: the one-liner, or the explanation. */
  back?: string
  misconception?: string
  options?: string[]
  correct?: number
  hint?: string
  /** Where the card lives in the course. */
  href: string
}

/** A stored schedule (the `reviews` row without its user columns). Dates are ISO timestamps. */
export interface ReviewState {
  due: string
  stability: number
  difficulty: number
  reps: number
  lapses: number
  state: number
  learningSteps: number
  scheduledDays: number
  lastReview: string | null
}

export const RATINGS = [
  { grade: Rating.Again, label: "Again", key: "1" },
  { grade: Rating.Hard, label: "Hard", key: "2" },
  { grade: Rating.Good, label: "Good", key: "3" },
  { grade: Rating.Easy, label: "Easy", key: "4" },
] as const

/** Card id pattern: "t:<layer>:<term slug>" or "q:<layer>:<question id>". */
export const CARD_ID = /^(t|q):\d{1,3}:[a-z0-9-]{1,64}$/

/** Every review card in the roadmap, in layer order. Ids never depend on array position. */
export function buildCards(layers: Layer[]): ReviewCard[] {
  const out: ReviewCard[] = []
  for (const l of [...layers].sort((a, b) => a.id - b.id)) {
    for (const t of l.mustKnow ?? []) {
      const anchor = termAnchor(l.id, t.term)
      out.push({ id: `t:${l.id}:${anchor.slice(`term-${l.id}-`.length)}`, kind: "term", layerId: l.id, front: t.term, back: t.oneLiner, misconception: t.misconception, href: `/layers/${l.id}#${anchor}` })
    }
    for (const q of l.quiz?.questions ?? []) {
      out.push({ id: `q:${l.id}:${q.id.toLowerCase()}`, kind: "quiz", layerId: l.id, front: q.question, back: q.explanation, options: q.options, correct: q.correct, hint: q.hint, href: `/layers/${l.id}#quiz` })
    }
  }
  return out.filter((c) => CARD_ID.test(c.id))
}

const scheduler = fsrs()

export function toCard(s: ReviewState | null | undefined, now: Date): Card {
  if (!s) return createEmptyCard(now)
  return {
    due: new Date(s.due), stability: s.stability, difficulty: s.difficulty,
    scheduled_days: s.scheduledDays, reps: s.reps, lapses: s.lapses, learning_steps: s.learningSteps,
    state: s.state as State, last_review: s.lastReview ? new Date(s.lastReview) : undefined,
  }
}

export function fromCard(c: Card): ReviewState {
  return {
    due: c.due.toISOString(), stability: c.stability, difficulty: c.difficulty, reps: c.reps, lapses: c.lapses,
    state: c.state, learningSteps: c.learning_steps, scheduledDays: c.scheduled_days,
    lastReview: c.last_review ? c.last_review.toISOString() : null,
  }
}

/** The next schedule after rating a card (a new card when there is no stored state). */
export function scheduleReview(prev: ReviewState | null | undefined, grade: Grade, now: Date): ReviewState {
  return fromCard(scheduler.next(toCard(prev, now), now, grade).card)
}

/** When each rating would bring the card back, for the rating buttons ("10m", "3d"). */
export function previewIntervals(prev: ReviewState | null | undefined, now: Date): Record<Grade, string> {
  const r = scheduler.repeat(toCard(prev, now), now)
  const out = {} as Record<Grade, string>
  for (const { grade } of RATINGS) out[grade] = formatInterval(r[grade].card.due.getTime() - now.getTime())
  return out
}

export function formatInterval(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000))
  if (min < 60) return `${min}m`
  const h = Math.round(min / 60)
  if (h < 24) return `${h}h`
  const d = Math.round(h / 24)
  if (d < 30) return `${d}d`
  const mo = Math.round(d / 30)
  return mo < 12 ? `${mo}mo` : `${Math.round(d / 365)}y`
}

export interface ReviewQueue {
  /** Cards you have seen and that are due now, most overdue first. */
  due: ReviewCard[]
  /** New cards from the layers you are working on, at most NEW_PER_SESSION. */
  fresh: ReviewCard[]
  /** New cards waiting in those layers (beyond this session too). */
  newAvailable: number
  /** Cards in FSRS "Review" state: learned at least once. */
  learned: number
  /** When the next card comes due, if nothing is due now. */
  nextDue: string | null
}

/**
 * The queue for now. Seen cards come back when FSRS says they're due; new cards come only from
 * `openLayers` (layers you have started), in course order.
 */
export function buildQueue(cards: ReviewCard[], states: Record<string, ReviewState>, openLayers: Set<number>, now: Date, newLimit = NEW_PER_SESSION): ReviewQueue {
  const t = now.getTime()
  const due: { c: ReviewCard; at: number }[] = []
  const fresh: ReviewCard[] = []
  let learned = 0, nextDue: number | null = null
  for (const c of cards) {
    const s = states[c.id]
    if (!s) { if (openLayers.has(c.layerId)) fresh.push(c); continue }
    if (s.state === State.Review) learned++
    const at = Date.parse(s.due)
    if (at <= t) due.push({ c, at })
    else if (nextDue === null || at < nextDue) nextDue = at
  }
  return {
    due: due.sort((a, b) => a.at - b.at).map((x) => x.c),
    fresh: fresh.slice(0, newLimit),
    newAvailable: fresh.length,
    learned,
    nextDue: nextDue === null ? null : new Date(nextDue).toISOString(),
  }
}

/** LM-07 retrieval XP: REVIEW_XP for each learned card still in the roadmap (a renamed card's old row earns nothing). */
export function retrievalXp(states: Record<string, ReviewState>, cards: ReviewCard[]): number {
  let n = 0
  for (const c of cards) if (states[c.id]?.state === State.Review) n++
  return n * REVIEW_XP
}

/** Layers whose new cards join the queue: started or with any item done, plus the current layer. */
export function openLayersOf(layerProgress: Record<string, { started?: boolean; coursesCompleted?: string[] }>, currentLayerId?: number): Set<number> {
  const s = new Set<number>()
  for (const [id, p] of Object.entries(layerProgress)) if (p.started || (p.coursesCompleted?.length ?? 0) > 0) s.add(Number(id))
  if (currentLayerId) s.add(currentLayerId)
  return s
}
