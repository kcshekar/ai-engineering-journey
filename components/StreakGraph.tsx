"use client"

import { useMemo, useRef, useState } from "react"
import { Flame, Table2, Grid3x3 } from "lucide-react"
import { addDays, parseDateKey, countStreak, formatDay } from "@/lib/loader"
import { useLocalToday } from "./useLocalToday"
import type { ActivityDay } from "@/types"

const WEEKS = 26
const DAYS  = 7

// Cells use local day keys (toISOString() would key them by UTC, a day early east of UTC), and the
// grid is built only in the browser, where "today" is the learner's day (null while server-rendering).
function buildGrid(activityMap: Record<string, ActivityDay>, today: string | null) {
  if (!today) return []
  // The last column is the current week (Monday to Sunday, like the weekly card), so today is always on the grid.
  const start = addDays(today, -((parseDateKey(today).getDay() + 6) % 7) - (WEEKS - 1) * DAYS)

  return Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: DAYS }, (_, d) => {
      const key = addDays(start, w * 7 + d)
      const e = activityMap[key] || {}
      return {
        date: key,
        total: e.total || 0,
        types: { view: e.view || 0, notes: e.notes || 0, code: e.code || 0, complete: e.complete || 0 },
        isFuture: key > today,
        isToday: key === today,
      }
    })
  )
}

// Heatmap ramp tokens (DS-03), per theme in app/globals.css.
function cellColor(total: number) {
  if (total === 0) return "var(--heat-0)"
  if (total <= 2)  return "var(--heat-1)"
  if (total <= 5)  return "var(--heat-2)"
  if (total <= 9)  return "var(--heat-3)"
  return "var(--heat-4)"
}

function tooltip(cell: ReturnType<typeof buildGrid>[0][0]) {
  if (cell.isFuture) return `${formatDay(cell.date)}: still to come`
  if (cell.total === 0) return `${formatDay(cell.date)}: no activity`
  const { view, notes, code, complete } = cell.types
  const parts = [`${formatDay(cell.date)}: ${cell.total} action${cell.total !== 1 ? "s" : ""}`]
  if (view)     parts.push(`${view} view${view !== 1 ? "s" : ""}`)
  if (notes)    parts.push(`${notes} note save${notes !== 1 ? "s" : ""}`)
  if (code)     parts.push(`${code} code save${code !== 1 ? "s" : ""}`)
  // Review ratings count toward the total only (no column of their own), so they are what's left over.
  const reviews = cell.total - view - notes - code - complete
  if (reviews > 0) parts.push(`${reviews} review${reviews !== 1 ? "s" : ""}`)
  if (complete) parts.push(`${complete} course${complete !== 1 ? "s" : ""} completed`)
  return parts.join(" · ")
}

interface Props { activityMap: Record<string, ActivityDay> }

export default function StreakGraph({ activityMap }: Props) {
  const today       = useLocalToday()
  const columns     = useMemo(() => buildGrid(activityMap, today), [activityMap, today])
  const monthLabels = useMemo(() => {
    const labels: { col: number; label: string }[] = []
    let last: number | null = null
    columns.forEach((col, i) => {
      const m = parseDateKey(col[0].date).getMonth()
      if (m === last) return
      last = m
      // A label is wider than one 16px column, so skip one that would touch the previous label.
      const prev = labels[labels.length - 1]
      if (prev && i - prev.col < 2) return
      labels.push({ col: i, label: parseDateKey(col[0].date).toLocaleString("default", { month: "short" }) })
    })
    return labels
  }, [columns])

  const totalDays = useMemo(() => Object.values(activityMap).filter((v) => v.total > 0).length, [activityMap])

  const streak = useMemo(() => (today ? countStreak(activityMap, today) : null), [activityMap, today])

  // LM-04 / DS-06: the grid is one Tab stop. Arrow keys move between days (rows are weekdays, columns weeks),
  // and the tooltip follows the focused or hovered cell. Screen readers get each cell's full text as its name.
  const [active, setActive] = useState<{ w: number; d: number } | null>(null)
  const [hover, setHover] = useState<{ w: number; d: number } | null>(null)
  // The tooltip shows for the hovered cell, or the focused one while focus is in the grid; Escape hides it (WCAG 1.4.13).
  const [tipOpen, setTipOpen] = useState(false)
  const [asTable, setAsTable] = useState(false)
  const grid = useRef<HTMLDivElement>(null)
  const lastW = columns.length - 1
  const todayPos = columns.length ? { w: lastW, d: columns[lastW].findIndex((c) => c.isToday) } : null
  const focusPos = active ?? todayPos
  const shown = hover ?? (tipOpen ? active : null)
  const shownCell = shown ? columns[shown.w]?.[shown.d] : undefined

  function move(e: React.KeyboardEvent) {
    if (e.key === "Escape") { setTipOpen(false); setHover(null); return }
    if (!focusPos) return
    const { w, d } = focusPos
    const next =
      e.key === "ArrowRight" ? { w: Math.min(w + 1, lastW), d } :
      e.key === "ArrowLeft" ? { w: Math.max(w - 1, 0), d } :
      e.key === "ArrowDown" ? { w, d: Math.min(d + 1, 6) } :
      e.key === "ArrowUp" ? { w, d: Math.max(d - 1, 0) } :
      e.key === "Home" ? { w: 0, d } : e.key === "End" ? { w: lastW, d } : null
    if (!next) return
    e.preventDefault()
    setActive(next)
    setTipOpen(true)
    grid.current?.querySelector<HTMLElement>(`[data-pos="${next.w}-${next.d}"]`)?.focus()
  }

  const activeDaysList = columns.flat().filter((c) => !c.isFuture && c.total > 0).reverse()

  return (
    <div className="streak-card">
      <div className="streak-header">
        <h2 className="streak-title"><Flame size={16} aria-hidden="true" /> Study Activity</h2>
        <div className="streak-stats">
          <span className="streak-badge"><Flame size={12} aria-hidden="true" /> {streak ?? "–"} day streak</span>
          <span className="streak-total">{totalDays} active days</span>
          <button type="button" className="streak-view-btn" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
            {asTable ? <Grid3x3 aria-hidden="true" /> : <Table2 aria-hidden="true" />} {asTable ? "Show as grid" : "Show as table"}
          </button>
        </div>
      </div>
      {asTable ? (
        <div className="streak-table-wrap">
          {activeDaysList.length === 0 ? <p className="streak-empty">No activity in the last 26 weeks yet.</p> : (
            <table className="streak-table">
              <caption className="sr-only">Active days in the last 26 weeks, newest first</caption>
              <thead><tr><th scope="col">Day</th><th scope="col">Actions</th><th scope="col">Views</th><th scope="col">Note saves</th><th scope="col">Code saves</th><th scope="col">Completed</th></tr></thead>
              <tbody>
                {activeDaysList.map((c) => (
                  <tr key={c.date}><th scope="row">{formatDay(c.date)}</th><td>{c.total}</td><td>{c.types.view}</td><td>{c.types.notes}</td><td>{c.types.code}</td><td>{c.types.complete}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
      <div className="streak-graph-wrapper">
        <div className="streak-days-labels" aria-hidden="true">
          {["Mo","Tu","We","Th","Fr","Sa","Su"].map((d, i) => (
            <span key={d} style={{ visibility: i % 2 === 0 ? "visible" : "hidden" }}>{d}</span>
          ))}
        </div>
        <div className="streak-graph-scroll">
          <div className="streak-months" aria-hidden="true">
            {monthLabels.map(({ col, label }) => (
              <span key={label + col} style={{ position: "absolute", left: col * 16 }}>{label}</span>
            ))}
          </div>
          <div ref={grid} className="streak-grid" role="grid" aria-label="Study activity, last 26 weeks. Arrow keys move between days." onKeyDown={move}
            onMouseLeave={() => setHover(null)}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTipOpen(false) }}>
            {Array.from({ length: DAYS }, (_, d) => (
              <div key={d} role="row" className="streak-row">
                {columns.map((col, w) => {
                  const cell = col[d]
                  const isFocus = focusPos?.w === w && focusPos?.d === d
                  return (
                    <div
                      key={cell.date}
                      role="gridcell"
                      data-pos={`${w}-${d}`}
                      tabIndex={isFocus ? 0 : -1}
                      aria-label={tooltip(cell)}
                      aria-current={cell.isToday ? "date" : undefined}
                      className={`streak-cell${cell.isToday ? " today" : ""}${cell.isFuture ? " future" : ""}`}
                      style={{ background: cell.isFuture ? "transparent" : cellColor(cell.total) }}
                      onFocus={() => { setActive({ w, d }); setTipOpen(true) }}
                      onMouseEnter={() => setHover({ w, d })}
                    />
                  )
                })}
              </div>
            ))}
            {shown && shownCell && (
              <div className={`streak-tooltip ${shown.w > lastW - 8 ? "from-right" : ""}`} aria-hidden="true"
                style={{ left: shown.w * 16 + (shown.w > lastW - 8 ? 13 : 6), top: shown.d * 16 }}>
                {tooltip(shownCell)}
              </div>
            )}
          </div>
        </div>
      </div>
      )}
      <div className="streak-legend" aria-hidden={asTable ? true : undefined}>
        <span>Less</span>
        {[0,2,4,7,10].map((n) => (
          <div key={n} className="streak-cell" style={{ background: cellColor(n) }} />
        ))}
        <span>More</span>
        <span className="streak-legend-types">view · notes · code · complete</span>
      </div>
    </div>
  )
}
