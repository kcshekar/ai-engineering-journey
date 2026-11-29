"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { AnimatePresence } from "framer-motion"
import { ArrowRight, Check, Flag, Hammer, Lock, MessageCircleQuestion, Trophy, X } from "lucide-react"
import ProgressRing from "./ui/ProgressRing"
import Drawer from "./ui/Drawer"
import KindIcon from "./ui/KindIcon"
import StageChip from "./ui/StageChip"
import TrackPicker from "./TrackPicker"
import type { Quest, QuestStop } from "@/lib/quest"
import type { Track } from "@/lib/tracks"

// Layout (px): each row has a fixed height, so the trail is drawn from known positions, no measuring.
const GATE_H = 76, STOP_H = 108, BOSS_H = 124
const NODE = 56, BOSS = 76
const OFFSETS = [0, 48, 96, 48] // zig-zag, from the left edge of the path
const PAD = 8

type Row =
  | { kind: "gate"; layerId: number; title: string; optional: boolean; y: number }
  | { kind: "stop"; stop: QuestStop; x: number; y: number }
  | { kind: "boss"; stop: QuestStop; x: number; y: number }

function layoutRows(stops: QuestStop[]) {
  const rows: Row[] = []
  let y = 0, n = 0, lastLayer = -1
  for (const s of stops) {
    if (s.layerId !== lastLayer) {
      const all = stops.filter((x) => x.layerId === s.layerId).every((x) => x.optional)
      rows.push({ kind: "gate", layerId: s.layerId, title: s.layerTitle, optional: all, y }); y += GATE_H; lastLayer = s.layerId
    }
    rows.push({ kind: "stop", stop: s, x: PAD + OFFSETS[n++ % OFFSETS.length] + NODE / 2, y: y + STOP_H / 2 }); y += STOP_H
    if (s.boss) { rows.push({ kind: "boss", stop: s, x: PAD + 48 + NODE / 2, y: y + BOSS_H / 2 }); y += BOSS_H }
  }
  return { rows, height: y }
}

/** Deep link into a stop's focus slice (UX-15), optionally opening one item. */
export function sliceHref(s: QuestStop, itemId?: string | null) {
  const q = new URLSearchParams({ items: s.slice, stop: s.id })
  if (itemId) q.set("item", itemId)
  return `/layers/${s.layerId}?${q.toString()}`
}

export default function QuestMap({ quest, flashStop, tracks, trackId, xp }: { quest: Quest; flashStop?: string; tracks?: Pick<Track, "id" | "label" | "description">[]; trackId?: string; xp?: number }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = quest.stops.find((s) => s.id === openId) ?? null
  const { rows, height } = layoutRows(quest.stops)
  const nodes = rows.filter((r): r is Extract<Row, { kind: "stop" | "boss" }> => r.kind !== "gate")
  const cur = quest.current

  // UX-14: /map?stop=<id> scrolls to that stop and flashes it (an outline only under reduced motion).
  useEffect(() => {
    if (!flashStop) return
    const el = document.getElementById(`stop-${flashStop}`)
    if (!el) return
    el.scrollIntoView({ block: "center" })
    el.focus({ preventScroll: true })
    el.classList.add("flash")
    const t = setTimeout(() => el.classList.remove("flash"), 2400)
    return () => clearTimeout(t)
  }, [flashStop])

  return (
    <div className="quest">
      <h1 className="sr-only">Roadmap map</h1>
      <section className="quest-card" aria-label="Your progress">
        <ProgressRing value={quest.percent} label="core done" />
        <div className="quest-rank">
          <span className="quest-kicker">Your rank</span>
          <span className="quest-rank-name">{quest.rank}</span>
          <div className="quest-ranks-bar" role="img" aria-label={`${quest.ranksEarned} of ${quest.ranksTotal} ranks earned`}>
            <span style={{ transform: `scaleX(${quest.ranksTotal ? quest.ranksEarned / quest.ranksTotal : 0})` }} />
          </div>
          <span className="quest-ranks-text" aria-hidden="true">{quest.ranksEarned} / {quest.ranksTotal} ranks earned</span>
          {xp !== undefined && <span className="quest-xp" title="XP comes from projects, quiz scores and cleared stages">{xp.toLocaleString("en")} XP</span>}
        </div>
        {cur ? (
          <div className="quest-next">
            <span className="quest-kicker">Up next · Layer {cur.layerId} · {cur.stageLabel}</span>
            <span className="quest-next-title">{cur.next?.title ?? cur.kicker}</span>
            <span className="quest-next-rank">Clear it to earn <strong>{cur.rank}</strong></span>
            <Link className="resume-cta" href={sliceHref(cur, cur.next?.id)}>Continue <ArrowRight aria-hidden="true" /></Link>
          </div>
        ) : (
          <div className="quest-next">
            <span className="quest-kicker">Path complete</span>
            <span className="quest-next-title">Every stop in your track is cleared.</span>
            <Link className="resume-secondary" href="/projects">See your projects</Link>
          </div>
        )}
      </section>

      {tracks && trackId && <TrackPicker tracks={tracks} current={trackId} />}

      <div className="quest-path" style={{ height }}>
        <svg className="quest-trail" width="100%" height={height} aria-hidden="true">
          {nodes.slice(1).map((b, i) => {
            const a = nodes[i]
            const lit = b.kind === "boss" ? b.stop.boss?.done : b.stop.state === "done"
            const midY = (a.y + b.y) / 2
            return <path key={i} className={lit ? "trail-lit" : "trail-base"} d={`M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`} />
          })}
        </svg>
        <ol className="quest-rows">
          {rows.map((r) => {
            if (r.kind === "gate") {
              return (
                <li key={`gate-${r.layerId}`} className="quest-gate" style={{ top: r.y, height: GATE_H }}>
                  <span className="quest-gate-num">L{r.layerId}</span>
                  <span className="quest-gate-title">{r.title}</span>
                  {r.optional && <StageChip>Optional in your track</StageChip>}
                </li>
              )
            }
            const s = r.stop
            const boss = r.kind === "boss"
            const size = boss ? BOSS : NODE
            const state = boss ? (s.boss?.done ? "done" : s.state === "current" ? "current" : "todo") : s.state
            const label = boss ? `Project: ${s.boss!.title}` : `Layer ${s.layerId} ${s.stageLabel}: ${s.kicker}`
            return (
              <li key={`${r.kind}-${s.id}`} className={`quest-row ${boss ? "is-boss" : ""}`} style={{ top: r.y - (boss ? BOSS_H : STOP_H) / 2, height: boss ? BOSS_H : STOP_H }}>
                <button type="button" id={boss ? undefined : `stop-${s.id}`}
                  className={`quest-node state-${state} tone-${s.color} ${s.optional ? "is-optional" : ""}`}
                  style={{ left: r.x - size / 2, width: size, height: size }}
                  aria-label={`${label}. ${state === "done" ? "Cleared" : state === "current" ? "Up next" : "Not started"}${s.required ? `, ${s.done} of ${s.required} core done` : ""}`}
                  aria-current={state === "current" && !boss ? "step" : undefined}
                  onClick={() => setOpenId(s.id)}>
                  {state === "done" ? <Check aria-hidden="true" /> : boss ? <Hammer aria-hidden="true" /> : state === "current" ? <Flag aria-hidden="true" /> : s.optional ? <Lock aria-hidden="true" /> : <span aria-hidden="true">{s.stageLabel[0]}</span>}
                </button>
                <div className="quest-label" style={{ left: r.x + size / 2 + 16 }} aria-hidden="true">
                  {boss ? (
                    <>
                      <span className="quest-label-kicker">Boss project{s.boss!.hours ? ` · ~${s.boss!.hours}h` : ""}</span>
                      <span className="quest-label-title">{s.boss!.title}</span>
                    </>
                  ) : (
                    <>
                      <span className="quest-label-kicker">{s.stageLabel}{s.required ? ` · ${s.done}/${s.required}` : ""}{s.optional ? " · optional" : ""}</span>
                      <span className="quest-label-title">{s.kicker}</span>
                      <span className="quest-label-rank">{s.state === "done" ? <><Trophy aria-hidden="true" /> {s.rank}</> : <>Earn: {s.rank}</>}</span>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      <AnimatePresence>
        {open && (
          <Drawer key={open.id} className="course-panel quest-drawer" labelledBy="stop-title" onRequestClose={() => setOpenId(null)}
            fallbackFocus={() => document.getElementById(`stop-${open.id}`)}>
            <div className="panel-header">
              <div className="panel-header-info">
                <span className="quest-kicker">Layer {open.layerId} · {open.layerTitle}</span>
                <h2 className="panel-course-title" id="stop-title">{open.stageLabel}: {open.kicker}</h2>
                <span className={`quest-rank-pill tone-${open.color}`}>
                  <Trophy aria-hidden="true" /> {open.state === "done" ? `Earned: ${open.rank}` : `Clear it to earn ${open.rank}`}
                </span>
              </div>
              <div className="panel-header-actions">
                <button className="panel-btn panel-btn-close" onClick={() => setOpenId(null)} aria-label="Close" title="Close (Esc)"><X size={16} /></button>
              </div>
            </div>
            <div className="panel-about quest-drawer-body">
              {open.required > 0 && <p className="quest-drawer-progress">{open.done} of {open.required} core items done</p>}
              {open.checkpoint && (
                <section className="quest-checkpoint" aria-labelledby="cp-title">
                  <h3 id="cp-title" className="about-label"><MessageCircleQuestion aria-hidden="true" /> Checkpoint (answer it in your notes)</h3>
                  <p>{open.checkpoint}</p>
                </section>
              )}
              <section className="about-section">
                <h3 className="about-label">In this stop</h3>
                <ul className="quest-items">
                  {open.items.map((it) => (
                    <li key={it.id}>
                      <Link href={sliceHref(open, it.id)} className={`week-item ${it.done ? "is-done" : ""}`}>
                        {it.done ? <Check role="img" aria-label="Done" /> : <span className="quest-item-dot" role="img" aria-label="Not done" />}
                        {it.kind && <KindIcon kind={it.kind} size={12} />}
                        <span className="week-item-title">{it.title}</span>
                        {open.boss?.id === it.id && <span className="week-item-opt">boss</span>}
                        {it.optional && <span className="week-item-opt">optional</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            <div className="panel-footer">
              {open.next
                ? <Link className="resume-cta" href={sliceHref(open, open.next.id)}>Continue: {open.next.title} <ArrowRight aria-hidden="true" /></Link>
                : <Link className="resume-secondary" href={sliceHref(open)}>Review this stop</Link>}
            </div>
          </Drawer>
        )}
      </AnimatePresence>
    </div>
  )
}
