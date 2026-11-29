"use client"

import { useRef } from "react"

export interface TabItem {
  id: string
  label: React.ReactNode
  className?: string
}

export const tabId = (base: string, id: string) => `${base}-tab-${id}`
export const panelId = (base: string, id: string) => `${base}-panel-${id}`

interface Props {
  tabs: TabItem[]
  active: string
  onChange: (id: string) => void
  /** Unique prefix for the tab and panel ids. */
  idBase: string
  /** Accessible name of the tab list. */
  label: string
  className?: string
  tabClassName?: string
}

/**
 * DS-06: an ARIA tab list (WAI-ARIA APG, automatic activation). One tab stop; Left/Right move and select,
 * Home/End jump. Pair it with <TabPanel> so each tab controls its panel.
 */
export default function Tabs({ tabs, active, onChange, idBase, label, className = "", tabClassName = "" }: Props) {
  const list = useRef<HTMLDivElement>(null)

  function onKeyDown(e: React.KeyboardEvent) {
    const i = tabs.findIndex((t) => t.id === active)
    const next =
      e.key === "ArrowRight" ? (i + 1) % tabs.length :
      e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length :
      e.key === "Home" ? 0 :
      e.key === "End" ? tabs.length - 1 : -1
    if (next < 0) return
    e.preventDefault()
    onChange(tabs[next].id)
    list.current?.querySelector<HTMLElement>(`#${CSS.escape(tabId(idBase, tabs[next].id))}`)?.focus()
  }

  return (
    <div ref={list} className={className} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((t) => {
        const selected = t.id === active
        return (
          <button key={t.id} type="button" role="tab" id={tabId(idBase, t.id)}
            aria-selected={selected} aria-controls={panelId(idBase, t.id)} tabIndex={selected ? 0 : -1}
            className={`${tabClassName} ${t.className ?? ""} ${selected ? "active" : ""}`.trim()}
            onClick={() => onChange(t.id)}>
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

/** The panel for the active tab. Focusable only when it holds no focusable content of its own. */
export function TabPanel({ idBase, id, className, focusable = true, children }: {
  idBase: string; id: string; className?: string; focusable?: boolean; children: React.ReactNode
}) {
  return (
    <div role="tabpanel" id={panelId(idBase, id)} aria-labelledby={tabId(idBase, id)} tabIndex={focusable ? 0 : undefined} className={className}>
      {children}
    </div>
  )
}
