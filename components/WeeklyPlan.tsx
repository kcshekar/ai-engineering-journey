"use client"

import { motion } from "framer-motion"
import { CalendarDays, Hammer, Terminal, CircleCheck, Circle } from "lucide-react"
import KindIcon from "./ui/KindIcon"
import type { WeekPlan, Course } from "@/types"
import { fadeUp, staggerList } from "@/lib/motion"


interface Props {
  weeklyPlan: WeekPlan[]
  currentWeek: number
  /** The layer's items, to list each week's items (UX-08). */
  courses?: Course[]
  completedIds?: string[]
  onOpenItem?: (id: string) => void
}

export default function WeeklyPlan({ weeklyPlan, currentWeek, courses = [], completedIds = [], onOpenItem }: Props) {
  const byId = new Map(courses.map((c) => [c.id, c]))
  const done = new Set(completedIds)
  return (
    <section className="weekly-plan" id="plan" aria-label="Weekly plan">
      <div className="weekly-plan-title">
        <CalendarDays /> Weekly Plan
      </div>
      <motion.div variants={staggerList(weeklyPlan.length)} initial="hidden" animate="show">
        {weeklyPlan.map((week) => (
          <motion.div
            key={week.week}
            className={`week-card ${week.week === currentWeek ? "active" : ""}`}
            variants={fadeUp}
          >
            <div className="week-card-header">
              <div>
                <div className="week-card-week">Week {week.week}</div>
                <div className="week-card-focus">{week.focus}</div>
              </div>
              <div className="week-card-daily">{week.dailyMinutes} min/day</div>
            </div>
            {onOpenItem && week.courses.some((id) => byId.has(id)) && (
              <ul className="week-items" aria-label={`Week ${week.week} items`}>
                {week.courses.map((id) => byId.get(id)).filter((c): c is Course => !!c).map((c) => (
                  <li key={c.id}>
                    <button type="button" className={`week-item ${done.has(c.id) ? "is-done" : ""}`} onClick={() => onOpenItem(c.id)}>
                      {done.has(c.id)
                        ? <CircleCheck aria-label="Done" role="img" />
                        : <Circle aria-label="Not done" role="img" />}
                      {c.kind && <KindIcon kind={c.kind} size={12} />}
                      <span className="week-item-title">{c.title}</span>
                      {c.track === "optional" && <span className="week-item-opt">optional</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="week-card-tasks">
              <div className="week-task build">
                <div className="week-task-label">
                  <Hammer style={{ width: 12, height: 12, display: "inline", verticalAlign: "middle", marginRight: 4 }} />
                  Build Task
                </div>
                <div className="week-task-text">{week.buildTask}</div>
              </div>
              <div className="week-task python">
                <div className="week-task-label">
                  <Terminal style={{ width: 12, height: 12, display: "inline", verticalAlign: "middle", marginRight: 4 }} />
                  Python Practice
                </div>
                <div className="week-task-text">{week.pythonTask}</div>
              </div>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </section>
  )
}
