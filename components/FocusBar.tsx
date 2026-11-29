"use client"

import Link from "next/link"
import { Crosshair, Map as MapIcon, Trophy, X } from "lucide-react"

interface Props {
  label: string
  done: number
  total: number
  cleared: boolean
  only: boolean
  onOnly: (v: boolean) => void
  stopId?: string
  onExit: () => void
}

/** UX-13 focus bar for a slice (`?items=&stop=`): what you're focused on, progress, and the way back (UX-14). */
export default function FocusBar({ label, done, total, cleared, only, onOnly, stopId, onExit }: Props) {
  return (
    <section className={`focus-bar ${cleared ? "is-cleared" : ""}`} aria-label="Focus">
      <div className="focus-bar-info">
        <span className="focus-bar-kicker">{cleared ? <Trophy aria-hidden="true" /> : <Crosshair aria-hidden="true" />} {cleared ? "Stop cleared" : "Focus"}</span>
        <span className="focus-bar-label">{label}</span>
        <span className="focus-bar-count">{done} of {total} core done</span>
      </div>
      <div className="focus-bar-actions">
        <div className="focus-switch" role="group" aria-label="Which items to show">
          <button type="button" aria-pressed={only} onClick={() => onOnly(true)}>Only these items</button>
          <button type="button" aria-pressed={!only} onClick={() => onOnly(false)}>Show all</button>
        </div>
        {stopId && (
          <Link href={`/map?stop=${encodeURIComponent(stopId)}`} className={cleared ? "resume-cta focus-back" : "resume-secondary"}>
            <MapIcon aria-hidden="true" /> Back to the map
          </Link>
        )}
        <button type="button" className="focus-exit" onClick={onExit} aria-label="Leave focus"><X aria-hidden="true" /></button>
      </div>
    </section>
  )
}
