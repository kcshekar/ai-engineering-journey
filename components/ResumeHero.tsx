"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowRight, Clock, History, Sparkles, Trophy } from "lucide-react"
import KindIcon from "./ui/KindIcon"
import StageChip from "./ui/StageChip"
import { DURATION, EASE_OUT } from "@/lib/motion"
import { localDateKey, parseDateKey } from "@/lib/loader"
import { useLocalToday } from "./useLocalToday"
import type { ResumeTarget } from "@/lib/loader"
import type { Layer } from "@/types"

const STAGE_LABEL = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" } as const
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// "Opened today" / "Opened 28 Nov" in the learner's time zone. lastEngaged is an ISO timestamp (older rows:
// a bare UTC date). Rendered only in the browser (today is null on the server), so hydration always matches.
function openedLabel(lastEngaged: string, today: string) {
  const d = lastEngaged.length > 10 ? new Date(lastEngaged) : parseDateKey(lastEngaged)
  if (Number.isNaN(d.getTime())) return null
  return localDateKey(d) === today ? "Opened today" : `Opened ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

interface Props {
  resume: ResumeTarget | null
  /** The last layer, shown when no layer has open core work. */
  currentLayer: Layer
  /** True when that layer's quiz has no score yet. */
  quizPending: boolean
  /** Set (to the track's label) when every required stop of a narrower track is cleared but the roadmap isn't. */
  trackDone?: string
}

// UX-01: one click from the dashboard to the item you were on, or the next open core item.
export default function ResumeHero({ resume, currentLayer, quizPending, trackDone }: Props) {
  const today = useLocalToday()
  const enter = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: DURATION.slow, ease: EASE_OUT } }

  if (!resume && trackDone) {
    return (
      <motion.section className="resume-hero bento-resume" aria-labelledby="resume-title" {...enter}>
        <div className="resume-kicker"><Trophy aria-hidden="true" /> {trackDone} track complete</div>
        <h2 id="resume-title" className="resume-title">Every required stop in your track is cleared</h2>
        <p className="resume-why">Stages your track marks optional still have open items. Pick a wider track, or keep going on the map.</p>
        <div className="resume-actions">
          <Link className="resume-cta" href="/map">Open the map <ArrowRight aria-hidden="true" /></Link>
        </div>
      </motion.section>
    )
  }

  if (!resume) {
    return (
      <motion.section className="resume-hero bento-resume" aria-labelledby="resume-title" {...enter}>
        <div className="resume-kicker"><Trophy aria-hidden="true" /> Roadmap core complete</div>
        <h2 id="resume-title" className="resume-title">Every core item is ticked</h2>
        <p className="resume-why">
          {quizPending
            ? `One step left: the Layer ${currentLayer.id} quiz. Optional items and projects stay open for practice.`
            : "Optional items and projects stay open for practice."}
        </p>
        <div className="resume-actions">
          {quizPending
            ? <Link className="resume-cta" href={`/layers/${currentLayer.id}#quiz`}>Take the Layer {currentLayer.id} quiz <ArrowRight aria-hidden="true" /></Link>
            : <Link className="resume-cta" href="/layers">Browse the layers <ArrowRight aria-hidden="true" /></Link>}
        </div>
      </motion.section>
    )
  }

  const { item, layerId, reason, lastEngaged } = resume
  const recent = reason === "recent"
  return (
    <motion.section className="resume-hero bento-resume" aria-labelledby="resume-title" {...enter}>
      <div className="resume-kicker">
        {recent ? <History aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
        {recent ? "Continue where you left off" : "Up next"}
      </div>
      <h2 id="resume-title" className="resume-title">{item.title}</h2>
      <div className="resume-meta">
        <span className="resume-layer">Layer {layerId}</span>
        {item.kind && <KindIcon kind={item.kind} size={14} />}
        {item.stage && <StageChip tone={item.stage}>{STAGE_LABEL[item.stage]}</StageChip>}
        {item.track === "optional" && <StageChip>Optional</StageChip>}
        {item.hours ? <span className="resume-hours"><Clock aria-hidden="true" /> ~{item.hours}h</span> : null}
        {item.platform && <span className="resume-platform">{item.platform}</span>}
      </div>
      {item.why && <p className="resume-why">{item.why}</p>}
      <div className="resume-actions">
        <Link className="resume-cta" href={`/layers/${layerId}?item=${encodeURIComponent(item.id)}`}>
          {recent ? "Resume" : "Start"} <ArrowRight aria-hidden="true" />
        </Link>
        <Link className="resume-secondary" href={`/layers/${layerId}`}>Open layer {layerId}</Link>
        {recent && lastEngaged && today && <span className="resume-when">{openedLabel(lastEngaged, today)}</span>}
      </div>
    </motion.section>
  )
}
