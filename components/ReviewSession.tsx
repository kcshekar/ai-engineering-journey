"use client"

import { useEffect, useEffectEvent, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, BookOpen, Brain, Check, Eye, Lightbulb, PartyPopper, Repeat2, TriangleAlert } from "lucide-react"
import Toast, { useToast } from "./ui/Toast"
import EmptyState from "./ui/EmptyState"
import { api } from "@/lib/api-client"
import { DURATION, EASE_OUT } from "@/lib/motion"
import { RATINGS, NEW_PER_SESSION, previewIntervals, type ReviewCard, type ReviewState } from "@/lib/reviews"
import type { Grade } from "ts-fsrs"

interface Props {
  cards: ReviewCard[]
  states: Record<string, ReviewState>
  dueCount: number
  newCount: number
  newAvailable: number
  learned: number
  total: number
  /** "2d": when the next card comes due, if none is due now (formatted on the server). */
  nextDueIn: string | null
}

/** Cards still in (re)learning that come back within this long are shown again in the same session. */
const REQUEUE_MS = 30 * 60_000

/**
 * Focus an element when it mounts. Stable (module level), so React calls it once per element, after
 * AnimatePresence has swapped the cards: the reveal button of a new card, "Good" once the answer
 * shows, the heading of the done screen.
 */
function focusOnMount(el: HTMLElement | null) {
  el?.focus({ preventScroll: true })
}

/**
 * LM-01/LM-02: one review session. Recall first (the answer stays hidden until you ask for it), then
 * rate how well you remembered; FSRS on the server decides when the card comes back.
 */
export default function ReviewSession({ cards, states: initialStates, dueCount, newCount, newAvailable, learned, total, nextDueIn }: Props) {
  const byId = new Map(cards.map((c) => [c.id, c]))
  const [queue, setQueue] = useState(() => cards.map((c) => c.id))
  const [states, setStates] = useState(initialStates)
  const [revealed, setRevealed] = useState<Record<Grade, string> | null>(null)
  const [saving, setSaving] = useState(false)
  const [reviewed, setReviewed] = useState(0)
  const [again, setAgain] = useState(0)
  const [pass, setPass] = useState(0)
  const { toast, show, dismiss } = useToast()
  const router = useRouter()

  const card = queue.length ? byId.get(queue[0]) ?? null : null

  function reveal() {
    if (!card || revealed) return
    setRevealed(previewIntervals(states[card.id], new Date()))
  }

  async function rate(grade: Grade) {
    if (!card || !revealed || saving) return
    setSaving(true)
    try {
      const res = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardId: card.id, rating: grade }) })
      if (!res.ok) throw new Error(String(res.status))
      const next = (await res.json()) as ReviewState
      api.logActivity("review")
      setStates((s) => ({ ...s, [card.id]: next }))
      setReviewed((n) => n + 1)
      if (grade === 1) setAgain((n) => n + 1)
      const soon = (next.state === 1 || next.state === 3) && Date.parse(next.due) - Date.now() < REQUEUE_MS
      // Shown again later in this session only when other cards come first; a lone card waits for its due time.
      setQueue((q) => (soon && q.length > 1 ? [...q.slice(1), q[0]] : q.slice(1)))
      setRevealed(null)
      setPass((p) => p + 1)
    } catch {
      show({ tone: "error", message: "Couldn't save that rating. Check your connection and rate the card again." })
    } finally {
      setSaving(false)
    }
  }


  // Space reveals; 1–4 rate. Ignored while typing or with a modifier held.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
    const t = e.target as HTMLElement | null
    if (t && (t.closest("input, textarea, select, [contenteditable=true], [role=dialog]"))) return
    if (!revealed && e.key === " " && t?.tagName !== "BUTTON" && t?.tagName !== "A") { e.preventDefault(); reveal() }
    const r = RATINGS.find((x) => x.key === e.key)
    if (revealed && r) { e.preventDefault(); rate(r.grade) }
  })
  useEffect(() => {
    const h = (e: KeyboardEvent) => onKey(e)
    window.addEventListener("keydown", h)
    return () => window.removeEventListener("keydown", h)
  }, [])

  const header = (
    <header className="projects-hero review-hero">
      <h1 className="section-title"><Brain aria-hidden="true" /> Review</h1>
      <p className="projects-hero-sub">Recall first, then check. Each card is a Must-know term or a quiz question from the layers you&apos;ve started. Rate how well you remembered and the card comes back just before you&apos;d forget it.</p>
      <dl className="review-stats">
        <div><dt>Due</dt><dd>{dueCount}</dd></div>
        <div><dt>New</dt><dd>{newCount}<span className="review-stat-of"> of {newAvailable}</span></dd></div>
        <div><dt>Learned</dt><dd>{learned}<span className="review-stat-of"> / {total}</span></dd></div>
      </dl>
    </header>
  )

  if (cards.length === 0) {
    return (
      <div className="review-page">
        {header}
        <EmptyState icon={<Check />} title="Nothing to review right now">
          {nextDueIn ? <>Your next card is due in {nextDueIn}. {newAvailable === 0 && "Start another layer to add new cards."}</> : <>Start a layer and its terms and quiz questions join this queue.</>}
        </EmptyState>
        <Link className="resume-secondary review-back" href="/">Back to the dashboard</Link>
      </div>
    )
  }

  // Cards finished in this session (a card that came back counts once, when it leaves the queue).
  const done = cards.length - new Set(queue).size
  return (
    <div className="review-page">
      {header}
      <p className="review-progress" aria-live="polite">
        {card ? <>{done} of {cards.length} done{again > 0 ? ` · ${again} again` : ""}</> : <>Session done · {cards.length} card{cards.length !== 1 ? "s" : ""}</>}
      </p>
      <div className="review-bar" aria-hidden="true"><span style={{ transform: `scaleX(${done / Math.max(1, cards.length)})` }} /></div>

      <AnimatePresence mode="wait" initial={false}>
        {card ? (
          <motion.article key={`${card.id}-${pass}`} className={`review-card kind-${card.kind}`} aria-labelledby="review-front"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: DURATION.base, ease: EASE_OUT }}>
            <div className="review-card-kicker">
              <span className={`review-kind kind-${card.kind}`}>{card.kind === "term" ? "Must-know term" : "Quiz question"}</span>
              <span>Layer {card.layerId}</span>
              {!states[card.id] && <span className="review-new">new</span>}
            </div>
            <h2 id="review-front" className="review-front">{card.kind === "term" ? <>Explain: <span className="review-term">{card.front}</span></> : card.front}</h2>
            {card.options && (
              <ol id="review-options" className="review-options" type="A">
                {card.options.map((o, i) => (
                  <li key={i} className={revealed && i === card.correct ? "is-correct" : ""}>
                    {o}{revealed && i === card.correct && <span className="sr-only"> (correct answer)</span>}
                  </li>
                ))}
              </ol>
            )}

            {!revealed ? (
              <div className="review-actions">
                <p className="review-prompt">Answer it in your head (or out loud) before you look.</p>
                <button ref={focusOnMount} type="button" className="resume-cta review-reveal" onClick={reveal} aria-describedby={`review-front${card.options ? " review-options" : ""}`}>
                  <Eye aria-hidden="true" /> Show answer <kbd>Space</kbd>
                </button>
              </div>
            ) : (
              <div className="review-answer">
                <div id="review-answer-body">
                {card.back && <p className="review-back-text">{card.back}</p>}
                {card.misconception && <p className="review-note"><TriangleAlert aria-hidden="true" /> <span><strong>Common mistake:</strong> {card.misconception}</span></p>}
                {card.kind === "quiz" && !card.options && (
                  <p className="review-note"><Lightbulb aria-hidden="true" /> <span><strong>Open question.</strong> Check your answer against your notes. {card.hint && <>Hint: {card.hint}</>}</span></p>
                )}
                </div>
                <Link href={card.href} className="review-source"><BookOpen aria-hidden="true" /> Open it in Layer {card.layerId}</Link>
                <div className="review-rate" role="group" aria-label="How well did you remember?" aria-describedby={`${card.options ? "review-options " : ""}review-answer-body`}>
                  {RATINGS.map((r) => (
                    <button key={r.grade} ref={r.grade === 3 ? focusOnMount : undefined} type="button" className={`review-rate-btn rate-${r.label.toLowerCase()}`}
                      aria-busy={saving || undefined} onClick={() => rate(r.grade)}
                      aria-label={`${r.label}, back in ${revealed[r.grade]} (key ${r.key})`}>
                      <span className="review-rate-label">{r.label}</span>
                      <span className="review-rate-int" aria-hidden="true">{revealed[r.grade]}</span>
                      <kbd aria-hidden="true">{r.key}</kbd>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.article>
        ) : (
          <motion.section key="done" className="review-card review-done" aria-labelledby="review-done-title"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DURATION.base, ease: EASE_OUT }}>
            <PartyPopper aria-hidden="true" className="review-done-icon" />
            <h2 id="review-done-title" className="review-front" tabIndex={-1} ref={focusOnMount}>Session done</h2>
            <p className="review-back-text">You reviewed {cards.length} card{cards.length !== 1 ? "s" : ""} in {reviewed} rating{reviewed !== 1 ? "s" : ""}{again > 0 ? <>; {again} came back for another go <Repeat2 aria-hidden="true" className="inline-icon" /></> : null}. Each one is scheduled for just before you&apos;d forget it.</p>
            <div className="review-done-actions">
              <Link href="/" className="resume-cta">Back to the dashboard <ArrowRight aria-hidden="true" /></Link>
              {newAvailable > newCount && <button type="button" className="resume-secondary" onClick={() => router.refresh()}>Another {Math.min(NEW_PER_SESSION, newAvailable - newCount)} new cards</button>}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
      <Toast toast={toast} onDismiss={dismiss} />
    </div>
  )
}
