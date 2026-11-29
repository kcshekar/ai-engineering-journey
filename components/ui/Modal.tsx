"use client"

import { useEffect, useRef } from "react"
import { motion } from "framer-motion"
import { DURATION, EASE_OUT } from "@/lib/motion"

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface Props {
  labelledBy: string
  onClose: () => void
  className?: string
  /** Element to focus on open (default: the dialog itself). */
  initialFocus?: React.RefObject<HTMLElement | null>
  children: React.ReactNode
}

/**
 * DS-06: a centred modal dialog (command palette, shortcut sheet). Same rules as Drawer: focus moves in,
 * Tab stays inside, Escape closes, focus goes back to the opener. Render inside AnimatePresence.
 */
export default function Modal({ labelledBy, onClose, className = "", initialFocus, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = panel.current
    const opener = document.activeElement as HTMLElement | null
    ;(initialFocus?.current ?? node)?.focus({ preventScroll: true })
    return () => {
      const active = document.activeElement
      if (opener && opener !== document.body && document.contains(opener) && (!active || active === document.body || node?.contains(active))) {
        opener.focus({ preventScroll: true })
      }
    }
  }, [initialFocus])

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented) return
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); return }
    if (e.key !== "Tab" || !panel.current) return
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (!items.length) { e.preventDefault(); return }
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  return (
    <>
      <motion.div className="modal-backdrop" aria-hidden="true" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: DURATION.fast }} />
      <motion.div ref={panel} className={`modal ${className}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: DURATION.base, ease: EASE_OUT }}>
        {children}
      </motion.div>
    </>
  )
}
