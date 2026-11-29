"use client"

import { useState } from "react"
import Link from "next/link"
import { BadgeCheck, BookOpenCheck, Circle, Sparkles } from "lucide-react"
import type { SkillRow, SkillStatus } from "@/lib/skills"

const LABEL: Record<SkillStatus, string> = { proven: "Proven", learned: "Learned", todo: "To do" }
const ICON: Record<SkillStatus, React.ElementType> = { proven: BadgeCheck, learned: BookOpenCheck, todo: Circle }
/** "Project: Ship X (3 hours)" → "Ship X". */
const short = (t: string) => t.replace(/^Project:\s*/, "").replace(/\s*\(\d+(\.\d+)?\s*hours?\)$/, "")

/** TR-03: skills that projects prove, with your status, the tracks that need them and your evidence. */
export default function SkillsView({ rows, tracks }: { rows: SkillRow[]; tracks: { id: string; label: string }[] }) {
  const [show, setShow] = useState<SkillStatus | "all">("all")
  const count = (s: SkillStatus) => rows.filter((r) => r.status === s).length
  const shown = show === "all" ? rows : rows.filter((r) => r.status === show)
  return (
    <div className="skills-page">
      <header className="projects-hero">
        <h1 className="section-title"><Sparkles aria-hidden="true" /> Skills</h1>
        <p className="projects-hero-sub">Job skills that the roadmap&apos;s projects prove. A skill is proven when you build a project that uses it; the evidence is what that project asks you to keep.</p>
        <p className="projects-hero-count"><span className="projects-hero-num">{count("proven")}</span><span className="projects-hero-of">/ {rows.length} <span className="sr-only">skills</span> proven</span></p>
      </header>
      <div className="focus-switch skills-filter" role="group" aria-label="Show skills">
        {(["all", "proven", "learned", "todo"] as const).map((s) => (
          <button key={s} type="button" aria-pressed={show === s} onClick={() => setShow(s)}>
            {s === "all" ? `All (${rows.length})` : `${LABEL[s]} (${count(s)})`}
          </button>
        ))}
      </div>
      <ul className="skills-list">
        {shown.map((r) => {
          const Icon = ICON[r.status]
          const built = r.projects.filter((p) => p.done)
          const next = r.projects.find((p) => !p.done)
          return (
            <li key={r.skill} className={`skill-row status-${r.status}`}>
              <div className="skill-row-head">
                <span className="skill-row-name">{r.skill}</span>
                <span className={`skill-status status-${r.status}`}><Icon aria-hidden="true" /> {LABEL[r.status]}</span>
              </div>
              <div className="skill-row-tracks" aria-label="Needed by these tracks">
                {tracks.map((t) => (
                  <span key={t.id} className={`skill-track ${r.requiredIn.includes(t.id) ? "on" : ""}`}>
                    {t.label}<span className="sr-only">{r.requiredIn.includes(t.id) ? ": required" : ": optional"}</span>
                  </span>
                ))}
              </div>
              {built.length > 0 ? (
                <div className="skill-row-evidence">
                  <span className="project-keep-label">Your evidence</span>
                  {built.map((p) => (
                    <details key={p.id} className="skill-evidence">
                      <summary>{short(p.title)} <span className="skill-from">({p.keep.length} to keep)</span></summary>
                      <ul>{p.keep.map((k) => <li key={k}>{k}</li>)}</ul>
                    </details>
                  ))}
                </div>
              ) : next ? (
                <p className="skill-row-next">Prove it: <Link href={`/layers/${next.layerId}?item=${encodeURIComponent(next.id)}`}>{short(next.title)}</Link> (Layer {next.layerId})</p>
              ) : null}
              {r.status === "learned" && <p className="skill-row-learned">Learned from {r.learnedFrom} item{r.learnedFrom !== 1 ? "s" : ""}; a project makes it provable.</p>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
