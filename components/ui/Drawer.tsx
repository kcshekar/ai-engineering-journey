"use client"

import { useEffect, useRef } from "react"
import { motion } from "framer-motion"
import { SPRING } from "@/lib/motion"

// Drawers can overlap for a moment (switching items: the old one slides out while the new one opens),
// so the scroll lock is counted and the page's own overflow comes back only when the last one closes.
let locks = 0
let savedOverflow = ""
// Where focus goes back to when the last drawer closes; a drawer opened over another keeps the first one's.
let opener: HTMLElement | null = null

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface Props {
  /** id of the element that names the dialog (its title). */
  labelledBy: string
  /** Where focus goes on close when the drawer opened with the page (deep link), so there was no opener. */
  fallbackFocus?: () => HTMLElement | null
  /** Escape, a backdrop click; the owner decides whether to close (it may save first). */
  onRequestClose: () => void
  className?: string
  children: React.ReactNode
}

/**
 * DS-06 / UX-04: a modal side drawer. role=dialog with aria-modal, focus moves in on open (also when it
 * opens with the page from a deep link), Tab and Shift+Tab stay inside, Escape asks to close, and focus
 * goes back to where it was on close. The page behind does not scroll while it is open.
 * Render it inside AnimatePresence so the exit slide plays.
 */
export default function Drawer({ labelledBy, onRequestClose, fallbackFocus, className = "", children }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const fallback = useRef(fallbackFocus)
  useEffect(() => { fallback.current = fallbackFocus }, [fallbackFocus])

  useEffect(() => {
    const node = panel.current
    if (locks++ === 0) {
      const active = document.activeElement as HTMLElement | null
      opener = active && active !== document.body ? active : null
      savedOverflow = document.body.style.overflow
      document.body.style.overflow = "hidden"
    }
    node?.focus({ preventScroll: true })
    return () => {
      // While another drawer is still open (switching items), focus stays in that one.
      if (--locks > 0) return
      document.body.style.overflow = savedOverflow
      const target = opener && document.contains(opener) ? opener : fallback.current?.() ?? null
      opener = null
      const active = document.activeElement
      if (target && (!active || active === document.body || node?.contains(active))) target.focus({ preventScroll: true })
    }
  }, [])

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented) return
    // The code editor uses Escape and Tab itself (Ctrl+M switches Tab to moving focus), so leave them to it.
    if ((e.target as HTMLElement).closest(".monaco-editor")) return
    if (e.key === "Escape") { e.preventDefault(); onRequestClose(); return }
    if (e.key !== "Tab" || !panel.current) return
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement)
    if (items.length === 0) { e.preventDefault(); return }
    const first = items[0], last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === panel.current)) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus() }
  }

  return (
    <>
      <motion.div key="backdrop" className="panel-backdrop" aria-hidden="true"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onRequestClose} />
      <motion.div key="panel" ref={panel} className={className}
        role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} onKeyDown={onKeyDown}
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={SPRING}
      >
        {children}
      </motion.div>
    </>
  )
}
