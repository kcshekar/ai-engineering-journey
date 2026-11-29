import Link from "next/link"
import { FolderGit2, ArrowRight, Check, Clock, Trophy } from "lucide-react"
import StageChip from "./ui/StageChip"
import type { LayerProjects } from "@/lib/loader"

const STAGE_LABEL = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" } as const

// UX-09 / FX-11: generated from the roadmap's project items (title, stage, hours, evidence to keep) and each
// layer's portfolio proof, with your done state. Nothing here is hardcoded, so it can't point at old folders.
export default function ProjectsView({ groups }: { groups: LayerProjects[] }) {
  const all = groups.flatMap((g) => g.projects)
  const built = all.filter((p) => p.done).length

  return (
    <div className="projects-page">
      <header className="projects-hero">
        <h1 className="section-title"><FolderGit2 aria-hidden="true" /> Projects</h1>
        <p className="projects-hero-sub">Every build in the roadmap, by layer. Each one says what to keep as proof. <Link href="/skills">See the skills they prove</Link>.</p>
        <p className="projects-hero-count">
          <span className="projects-hero-num">{built}</span><span className="projects-hero-of">/ {all.length} <span className="sr-only">projects</span> built</span>
        </p>
      </header>

      {groups.map(({ layer, projects }) => (
        <section key={layer.id} className="projects-layer" aria-labelledby={`projects-l${layer.id}`}>
          <div className="projects-layer-head">
            <h2 id={`projects-l${layer.id}`}><span className="projects-layer-num">L{layer.id}</span> {layer.title}</h2>
            <Link href={`/layers/${layer.id}#items`} className="card-link">Open layer <ArrowRight aria-hidden="true" /></Link>
          </div>

          {layer.portfolioProof && (
            <div className="portfolio-proof projects-proof">
              <div className="portfolio-proof-title"><Trophy size={14} aria-hidden="true" /> Portfolio proof: {layer.portfolioProof.title}</div>
              {layer.portfolioProof.evidence.length > 0 && <ul>{layer.portfolioProof.evidence.map((e) => <li key={e}>{e}</li>)}</ul>}
            </div>
          )}

          {projects.length > 0 && (
            <ul className="projects-grid projects-list">
              {projects.map(({ item, done }) => (
                <li key={item.id} className={`project-card project-item ${done ? "is-done" : ""}`}>
                  <div className="project-item-top">
                    {item.stage && <StageChip tone={item.stage}>{STAGE_LABEL[item.stage]}</StageChip>}
                    {item.track === "optional" && <StageChip>Optional</StageChip>}
                    {item.hours ? <span className="project-item-hours"><Clock aria-hidden="true" /> ~{item.hours}h</span> : null}
                    <span className={`project-item-status ${done ? "done" : ""}`}>
                      {done ? <><Check aria-hidden="true" /> Built</> : "Not built yet"}
                    </span>
                  </div>
                  <h3 className="card-name">
                    <Link href={`/layers/${layer.id}?item=${encodeURIComponent(item.id)}`} className="project-item-link">{item.title}</Link>
                  </h3>
                  {item.why && <p className="card-desc">{item.why}</p>}
                  {item.keep && item.keep.length > 0 && (
                    <div className="project-keep">
                      <span className="project-keep-label">Keep as evidence</span>
                      <ul>{item.keep.map((k) => <li key={k}>{k}</li>)}</ul>
                    </div>
                  )}
                  {item.skills && item.skills.length > 0 && (
                    <div className="card-tags">{item.skills.map((s) => <span key={s} className="card-tag">{s}</span>)}</div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  )
}
