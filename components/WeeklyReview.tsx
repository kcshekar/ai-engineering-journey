"use client"

import Link from "next/link"
import { CalendarCheck, ArrowRight, Brain } from "lucide-react"
import { useLocalToday } from "./useLocalToday"
import { weekStats } from "@/lib/mechanics"
import type { ActivityDay } from "@/types"

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

/**
 * UX-16 + LM-04: this week at a glance. The goal is active days per week, so one quiet day never resets
 * anything; the run counts weeks. Rendered in the browser only (the learner's own "today").
 */
export default function WeeklyReview({ activity, next, review }: { activity: Record<string, ActivityDay>; next: { title: string; href: string } | null; review?: { due: number; fresh: number } }) {
  const today = useLocalToday()
  if (!today) return <section className="weekly-review bento-weekly" aria-label="This week" />
  const w = weekStats(activity, today)
  const ticked = w.days.reduce((n, d) => n + (activity[d.date]?.complete ?? 0), 0)
  const left = Math.max(0, w.goal - w.activeDays)
  return (
    <section className="weekly-review bento-weekly" aria-labelledby="weekly-title">
      <h2 id="weekly-title" className="weekly-title"><CalendarCheck aria-hidden="true" /> This week</h2>
      <p className="weekly-goal"><strong>{w.activeDays}</strong> active day{w.activeDays !== 1 ? "s" : ""} · goal {w.goal}{w.met ? " · met" : ""}</p>
      <ol className="weekly-days" aria-label="Days this week">
        {w.days.map((d, i) => (
          <li key={d.date} aria-current={d.date === today ? "date" : undefined} className={`weekly-day ${d.active ? "on" : ""} ${d.future ? "future" : ""} ${d.date === today ? "today" : ""}`}>
            <span className="weekly-dot" aria-hidden="true" />
            <span className="weekly-dow">{DOW[i]}</span>
            <span className="sr-only">{d.future ? "still to come" : d.active ? "active" : "no activity"}</span>
          </li>
        ))}
      </ol>
      <ul className="weekly-facts">
        <li>{w.weekStreak > 0 ? <><strong>{w.weekStreak}</strong> week{w.weekStreak !== 1 ? "s" : ""} in a row on goal</> : "Meet the goal to start a weekly run"}</li>
        <li><strong>{ticked}</strong> tick{ticked !== 1 ? "s" : ""} or unticks this week</li>
        {!w.met && <li>{left} more active day{left !== 1 ? "s" : ""} to meet the goal. A missed day doesn&apos;t reset anything.</li>}
      </ul>
      {review && (review.due > 0 || review.fresh > 0) && (
        <Link href="/review" className="review-due-link">
          <Brain aria-hidden="true" />
          <span className="review-due-text">{review.due > 0 ? <><strong>{review.due}</strong> card{review.due !== 1 ? "s" : ""} due</> : "Review ready"}{review.fresh > 0 && <> · {review.fresh} new</>}</span>
          <span className="review-due-cta">Review <ArrowRight aria-hidden="true" /></span>
        </Link>
      )}
      {next && <Link href={next.href} className="weekly-next">Next: {next.title} <ArrowRight aria-hidden="true" /></Link>}
    </section>
  )
}
