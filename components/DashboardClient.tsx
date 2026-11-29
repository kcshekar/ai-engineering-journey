"use client"

import { motion } from "framer-motion"
import Link from "next/link"
import { Clock, Layers, Flame, Hammer, Terminal, ListChecks, FolderGit2, Check } from "lucide-react"
import ProgressRing from "./ui/ProgressRing"
import StatTile from "./ui/StatTile"
import ResumeHero from "./ResumeHero"
import { DURATION, EASE_OUT, staggerDelay } from "@/lib/motion"
import RoadmapSelector from "./RoadmapSelector"
import ProgressBar from "./ProgressBar"
import StreakGraph from "./StreakGraph"
import {
  getCurrentLayer, getCurrentWeek, getCompletedCount, getRequiredCount, getLayerHours,
  calculateOverallProgress, getLayerDeadline, getDeadlineStatus, getLayerStatus,
  getHoursDone, countStreak, countDoneUnits, type ResumeTarget,
} from "@/lib/loader"
import { useLocalToday } from "./useLocalToday"
import type { RoadmapData, ActivityDay, LayerProgressEntry } from "@/types"

const pageVariants = {
  initial: { opacity: 0, y: 8 },
  in: { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASE_OUT } },
}

interface Props {
  initialRoadmap: RoadmapData
  initialActivityMap: Record<string, ActivityDay>
  resume: ResumeTarget | null
}

export default function DashboardClient({ initialRoadmap, initialActivityMap, resume }: Props) {
  // Read-only view: the dashboard never edits progress, so it renders the server data directly.
  const roadmap = initialRoadmap
  const activityMap = initialActivityMap

  const currentLayer   = getCurrentLayer(roadmap.layers, roadmap.progress)
  const currentWeekPlan = getCurrentWeek(currentLayer, roadmap.progress.currentWeek)
  const overallPercent = calculateOverallProgress(roadmap.layers, roadmap.progress)
  const completedCount = getCompletedCount(currentLayer, roadmap.progress)
  const currentLayerStatus = getLayerStatus(currentLayer, roadmap.progress.layerProgress)

  const currentLayerProgress = roadmap.progress.layerProgress[String(currentLayer.id)] as LayerProgressEntry | undefined
  const currentDeadline  = getLayerDeadline(currentLayer, currentLayerProgress)
  const deadlineStatus   = getDeadlineStatus(currentDeadline)

  const hoursDone  = getHoursDone(roadmap.layers, roadmap.progress)
  const today      = useLocalToday() // null while server-rendering, so server and browser days can't disagree
  const streak     = today ? `${countStreak(activityMap, today)}d` : "–"

  // UX-17 stats strip: layers, items, hours, projects, streak.
  const lpOf = (id: number) => roadmap.progress.layerProgress[String(id)] as LayerProgressEntry | undefined
  const layersDone = roadmap.layers.filter((l) => getLayerStatus(l, roadmap.progress.layerProgress) === "completed").length
  const ticked = (l: (typeof roadmap.layers)[number]) => new Set(lpOf(l.id)?.coursesCompleted ?? [])
  const allItems = roadmap.layers.flatMap((l) => l.courses.map((c) => ({ c, done: ticked(l).has(c.id) })))
  const projects = allItems.filter(({ c }) => c.kind === "project")

  return (
    <motion.div className="dashboard bento" variants={pageVariants} initial="initial" animate="in">
      <h1 className="sr-only">Dashboard</h1>
      <ResumeHero resume={resume} currentLayer={currentLayer} quizPending={currentLayerProgress?.quizScore == null} />

      <div className="progress-ring-card bento-ring">
        <RoadmapSelector meta={roadmap.meta} />
        <ProgressRing value={overallPercent} />
        <div className="progress-ring-title">Layer {currentLayer.id} of {roadmap.meta.totalLayers}</div>
        <div className="progress-ring-role">{roadmap.meta.targetRole}</div>
      </div>

      <div className="stats-row bento-stats">
        {([
          { icon: Layers,     tone: "cyan",   value: `${layersDone}/${roadmap.layers.length}`, label: "Layers done" },
          { icon: ListChecks, tone: "green",  value: `${allItems.filter((i) => i.done).length}/${allItems.length}`, label: "Items ticked" },
          { icon: Clock,      tone: "amber",  value: `${hoursDone}h`, label: "Est. hours done" },
          { icon: FolderGit2, tone: "purple", value: `${projects.filter((i) => i.done).length}/${projects.length}`, label: "Projects built" },
          { icon: Flame,      tone: "rose",   value: streak, label: "Day streak" },
        ] satisfies Omit<React.ComponentProps<typeof StatTile>, "index">[]).map((stat, i) => (
          <StatTile key={stat.label} {...stat} index={i} />
        ))}
      </div>

      <div className="current-layer-card bento-week">
        <div className="current-layer-header">
          <div>
            <div className="current-layer-name">Layer {currentLayer.id}: {currentLayer.title}</div>
            <div className="current-layer-desc">{currentLayer.description}</div>
          </div>
          <div className={`current-layer-badge status-${currentLayerStatus}`}>
            {currentLayerStatus.replace("-", " ")}
          </div>
        </div>
        <ProgressBar label="Core progress" value={completedCount} max={getRequiredCount(currentLayer)} />
        {(() => {
          const { required, optional } = getLayerHours(currentLayer)
          return required + optional > 0 ? (
            <div className="hours-chip"><Clock size={13} /><span>~{required}h core</span>{optional > 0 && <span className="hours-chip-optional">+{optional}h optional</span>}</div>
          ) : null
        })()}
        {deadlineStatus.status !== "none" && (
          <div className={`deadline-badge-dash deadline-${deadlineStatus.status}`}>
            {deadlineStatus.status === "overdue"
              ? `Overdue by ${Math.abs(deadlineStatus.daysRemaining!)}d`
              : `${deadlineStatus.daysRemaining}d to deadline`}
          </div>
        )}
        <div className="current-layer-weeks">
          {currentLayer.weeklyPlan.map((w) => (
            <div key={w.week} className={`week-chip ${w.week === roadmap.progress.currentWeek ? "active" : ""}`}>
              <span className="week-chip-num">Week {w.week}</span>
              <span className="week-chip-focus">{w.focus}</span>
            </div>
          ))}
        </div>
      </div>

      <section className="layer-rings bento-layers" aria-labelledby="layer-rings-title">
        <h2 id="layer-rings-title" className="layer-rings-title"><Layers aria-hidden="true" /> All layers</h2>
        <ul className="layer-rings-grid">
          {roadmap.layers.map((l) => {
            const required = getRequiredCount(l)
            const pct = required ? Math.round((countDoneUnits(l, lpOf(l.id)?.coursesCompleted ?? []) / required) * 100) : 0
            const status = getLayerStatus(l, roadmap.progress.layerProgress)
            return (
              <li key={l.id}>
                <Link href={`/layers/${l.id}`} className={`layer-ring-link status-${status}${l.id === currentLayer.id ? " current" : ""}`}
                  aria-current={l.id === currentLayer.id ? "step" : undefined}
                  aria-label={`Layer ${l.id}: ${l.title}, ${pct}% core done${status === "completed" ? ", completed" : ""}`}>
                  <ProgressRing value={pct} size="sm" label="core done" />
                  <span className="layer-ring-num">L{l.id}</span>
                  <span className="layer-ring-name">{l.title}</span>
                  {status === "completed" && <span className="layer-ring-done"><Check aria-hidden="true" /> Done</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <motion.div className="bento-streak" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DURATION.base, ease: EASE_OUT, delay: staggerDelay(5) }}>
        <StreakGraph activityMap={activityMap} />
      </motion.div>

      {currentWeekPlan && (
        <>
          <motion.div className="today-card build bento-half" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DURATION.base, ease: EASE_OUT, delay: staggerDelay(6) }}>
            <div className="today-card-label"><Hammer /> Build Task &mdash; Week {currentWeekPlan.week}</div>
            <div className="today-card-text">{currentWeekPlan.buildTask}</div>
          </motion.div>
          <motion.div className="today-card python bento-half" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DURATION.base, ease: EASE_OUT, delay: staggerDelay(7) }}>
            <div className="today-card-label"><Terminal /> Python Practice</div>
            <div className="today-card-text">{currentWeekPlan.pythonTask}</div>
          </motion.div>
        </>
      )}
    </motion.div>
  )
}
