"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { ArrowRight, Eye, EyeOff, Trophy } from "lucide-react"
import type { Course } from "@/types"

export const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "items", label: "Items" },
  { id: "plan", label: "Plan" },
  { id: "quiz", label: "Quiz" },
] as const

// "Hide done" is a per-browser convenience, so it lives in localStorage (and falls back to off when
// storage is blocked). Read as an external store: the server renders "off" and the browser switches.
const HIDE_KEY = "layer-hide-done"
const listeners = new Set<() => void>()
function readHide() { try { return localStorage.getItem(HIDE_KEY) === "1" } catch { return false } }
function subscribeHide(cb: () => void) {
  listeners.add(cb); window.addEventListener("storage", cb)
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb) }
}
export function useHideDone(): [boolean, (v: boolean) => void] {
  const hide = useSyncExternalStore(subscribeHide, readHide, () => false)
  const set = (v: boolean) => {
    try { localStorage.setItem(HIDE_KEY, v ? "1" : "0") } catch { /* blocked storage: the toggle just doesn't stick */ }
    listeners.forEach((l) => l())
  }
  return [hide, set]
}

/**
 * The last section whose top has passed the line just under the sub-nav (at the page bottom: the last
 * section), for aria-current. Also publishes the bar's height as --subnav-h, which sets the page's
 * scroll-padding so jumps and focused elements never end up under the sticky bars (WCAG 2.4.11).
 */
function useActiveSection(nav: React.RefObject<HTMLElement | null>) {
  const [active, setActive] = useState<string>("overview")
  useEffect(() => {
    const el = nav.current
    const root = document.documentElement
    const ro = new ResizeObserver(() => { if (el) root.style.setProperty("--subnav-h", `${Math.ceil(el.offsetHeight)}px`) })
    if (el) ro.observe(el)
    let frame = 0
    const update = () => {
      frame = 0
      const LINE = (el?.getBoundingClientRect().bottom ?? 120) + 24
      const scrollable = root.scrollHeight > window.innerHeight + 4
      const atBottom = scrollable && window.innerHeight + window.scrollY >= root.scrollHeight - 4
      let current: string = SECTIONS[0].id
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id)
        if (el && el.getBoundingClientRect().top <= LINE) current = s.id
      }
      setActive(atBottom ? SECTIONS[SECTIONS.length - 1].id : current)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    onScroll()
    return () => {
      window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(frame)
      ro.disconnect(); root.style.removeProperty("--subnav-h")
    }
  }, [nav])
  return active
}

interface Props {
  nextItem: Course | null
  onOpenNext: (id: string) => void
  /** True when the core work is done and the quiz has no score yet. */
  quizNext: boolean
  hideDone: boolean
  onHideDone: (v: boolean) => void
  doneCount: number
}

/** UX-05: sticky layer sub-nav with the section links, "Hide done" and the next open core item. */
export default function LayerSubNav({ nextItem, onOpenNext, quizNext, hideDone, onHideDone, doneCount }: Props) {
  const nav = useRef<HTMLElement>(null)
  const active = useActiveSection(nav)
  return (
    <nav ref={nav} className="layer-subnav" aria-label="Layer sections">
      <ul className="layer-subnav-links">
        {SECTIONS.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`} className={active === s.id ? "active" : ""} aria-current={active === s.id ? "location" : undefined}>{s.label}</a>
          </li>
        ))}
      </ul>
      <div className="layer-subnav-actions">
        {(doneCount > 0 || hideDone) && (
          <button type="button" className="layer-subnav-toggle" aria-pressed={hideDone} onClick={() => onHideDone(!hideDone)}>
            {hideDone ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />} <span className="layer-subnav-text">Hide done</span> ({doneCount})
          </button>
        )}
        {nextItem ? (
          <button type="button" className="layer-subnav-next" onClick={() => onOpenNext(nextItem.id)} title={nextItem.title}>
            <span className="layer-subnav-next-label">Next<span className="layer-subnav-text">:</span></span> <span className="layer-subnav-next-title layer-subnav-text">{nextItem.title}</span> <ArrowRight aria-hidden="true" />
          </button>
        ) : quizNext ? (
          <a href="#quiz" className="layer-subnav-next"><Trophy aria-hidden="true" /> Take the quiz</a>
        ) : null}
      </div>
    </nav>
  )
}
