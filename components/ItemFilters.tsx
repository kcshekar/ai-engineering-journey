"use client"

import { Filter, X } from "lucide-react"
import type { Course, ItemKind, ItemPrice, Stage } from "@/types"

export interface Filters {
  notDone: boolean
  hasNotes: boolean
  kinds: ItemKind[]
  prices: ItemPrice[]
  stages: Stage[]
  skill: string | null
}

export const NO_FILTERS: Filters = { notDone: false, hasNotes: false, kinds: [], prices: [], stages: [], skill: null }

export function filtersActive(f: Filters) {
  return f.notDone || f.hasNotes || f.kinds.length > 0 || f.prices.length > 0 || f.stages.length > 0 || !!f.skill
}

/** UX-11: does an item pass the filters? (Within a group, any value matches; across groups, all must.) */
export function matchesFilters(f: Filters, c: Course, done: boolean, hasNotes: boolean) {
  if (f.notDone && done) return false
  if (f.hasNotes && !hasNotes) return false
  if (f.kinds.length && !(c.kind && f.kinds.includes(c.kind))) return false
  if (f.prices.length && !(c.price && f.prices.includes(c.price))) return false
  if (f.stages.length && !(c.stage && f.stages.includes(c.stage))) return false
  if (f.skill && !(c.skills ?? []).includes(f.skill)) return false
  return true
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
const STAGE_LABEL: Record<Stage, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" }
const PRICE_LABEL: Record<ItemPrice, string> = { free: "Free", freemium: "Freemium", paid: "Paid" }

interface Props { courses: Course[]; value: Filters; onChange: (f: Filters) => void; matching: number }

/** Filter chips over the layer's items. Only values that occur in this layer are offered. */
export default function ItemFilters({ courses, value: f, onChange, matching }: Props) {
  const kinds = [...new Set(courses.map((c) => c.kind).filter((k): k is ItemKind => !!k))]
  const prices = [...new Set(courses.map((c) => c.price).filter((p): p is ItemPrice => !!p))]
  const stages = (["beginner", "intermediate", "advanced"] as Stage[]).filter((s) => courses.some((c) => c.stage === s))
  const active = filtersActive(f)
  const chip = (label: string, on: boolean, click: () => void) => (
    <button key={label} type="button" className="filter-chip" aria-pressed={on} onClick={click}>{label}</button>
  )
  return (
    <div className="item-filters" role="group" aria-label="Filter items">
      <span className="item-filters-label"><Filter aria-hidden="true" /> Filter</span>
      {chip("Not done", f.notDone, () => onChange({ ...f, notDone: !f.notDone }))}
      {chip("Has notes", f.hasNotes, () => onChange({ ...f, hasNotes: !f.hasNotes }))}
      {stages.length > 1 && stages.map((s) => chip(STAGE_LABEL[s], f.stages.includes(s), () => onChange({ ...f, stages: toggle(f.stages, s) })))}
      {kinds.length > 1 && kinds.map((k) => chip(k[0].toUpperCase() + k.slice(1), f.kinds.includes(k), () => onChange({ ...f, kinds: toggle(f.kinds, k) })))}
      {prices.length > 1 && prices.map((p) => chip(PRICE_LABEL[p], f.prices.includes(p), () => onChange({ ...f, prices: toggle(f.prices, p) })))}
      {f.skill && (
        <button type="button" className="filter-chip" aria-pressed="true" onClick={() => onChange({ ...f, skill: null })} aria-label={`Skill: ${f.skill}. Remove`}>
          Skill: {f.skill} <X aria-hidden="true" />
        </button>
      )}
      <span className="item-filters-count" role="status">{active ? `${matching} match${matching === 1 ? "" : "es"}` : ""}</span>
      {active && <button type="button" className="item-filters-clear" onClick={() => onChange(NO_FILTERS)}>Clear filters</button>}
    </div>
  )
}
