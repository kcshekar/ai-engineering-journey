"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, CheckCircle2, X } from "lucide-react"
import { DURATION, EASE_OUT } from "@/lib/motion"

export interface ToastData {
  message: string
  tone: "info" | "error"
  action?: { label: string; onClick: () => void }
}

/** Info toasts close after this long; errors stay until dismissed. */
export const TOAST_MS = 5000

/** One toast at a time: a new one replaces the old, except that an info toast never hides an error. */
export function useToast() {
  const [toast, setToast] = useState<(ToastData & { id: number }) | null>(null)
  const next = useRef(0)
  const show = useCallback((t: ToastData) => {
    const id = ++next.current
    setToast((cur) => (cur?.tone === "error" && t.tone === "info" ? cur : { ...t, id }))
  }, [])
  const dismiss = useCallback(() => setToast(null), [])
  return { toast, show, dismiss }
}

/**
 * DS-06: a toast in a live region that is always on the page (so screen readers hear it). Info toasts
 * close after TOAST_MS; the timer pauses while the pointer or focus is on the toast (WCAG 2.2.1).
 * Errors use role=alert and stay until dismissed.
 */
export default function Toast({ toast, onDismiss }: { toast: (ToastData & { id: number }) | null; onDismiss: () => void }) {
  // The pause belongs to one toast, so a toast removed under the pointer (no mouseleave) can't leave it stuck.
  const [pausedFor, setPausedFor] = useState<number | null>(null)
  const paused = toast !== null && pausedFor === toast.id
  const left = useRef(TOAST_MS)
  const startedAt = useRef(0)
  const id = toast?.id

  // Each new toast gets the full time.
  useEffect(() => { left.current = TOAST_MS }, [id])

  useEffect(() => {
    if (!toast || toast.tone === "error" || paused) return
    startedAt.current = Date.now()
    const timer = setTimeout(onDismiss, left.current)
    return () => { clearTimeout(timer); left.current -= Date.now() - startedAt.current }
  }, [toast, paused, onDismiss])

  // Two sibling live regions that stay on the page: polite for info, assertive for errors (never nested).
  const region = (tone: ToastData["tone"]) => (
    <div className="toast-region" aria-live={tone === "error" ? "assertive" : "polite"} role={tone === "error" ? "alert" : "status"}>
      <AnimatePresence>
        {toast && toast.tone === tone && (
          <motion.div key={toast.id} className={`toast toast-${toast.tone}`}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
            transition={{ duration: DURATION.base, ease: EASE_OUT }}
            onMouseEnter={() => setPausedFor(toast.id)} onMouseLeave={() => setPausedFor(null)}
            onFocus={() => setPausedFor(toast.id)} onBlur={() => setPausedFor(null)}>
            {toast.tone === "error" ? <AlertCircle aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
            <span className="toast-message">{toast.message}</span>
            {toast.action && (
              <button type="button" className="toast-action" onClick={() => { toast.action!.onClick(); onDismiss() }}>
                {toast.action.label}
              </button>
            )}
            <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss"><X aria-hidden="true" /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
  return <>{region("info")}{region("error")}</>
}
