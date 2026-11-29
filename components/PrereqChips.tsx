"use client"

import { CircleCheck, CircleDashed } from "lucide-react"

export interface PrereqLink {
  id: string
  title: string
  layerId: number
  done: boolean
}

interface Props {
  items: PrereqLink[]
  /** The layer being viewed, so chips for other layers name theirs. */
  layerId: number
  onPick: (item: PrereqLink) => void
  label?: string
}

/**
 * UX-07: prerequisite chips. Each opens its item; a done one shows a check, an open one is dashed
 * ("not done yet", in text too, never by colour alone).
 */
export default function PrereqChips({ items, layerId, onPick, label = "Needs first" }: Props) {
  if (items.length === 0) return null
  return (
    <div className="prereq-chips">
      <span className="prereq-chips-label">{label}</span>
      <ul>
        {items.map((p) => (
          <li key={p.id}>
            <button type="button" className={`prereq-chip ${p.done ? "is-done" : "is-open"}`}
              onClick={(e) => { e.stopPropagation(); onPick(p) }}
              aria-label={`${p.title}${p.layerId !== layerId ? `, layer ${p.layerId}` : ""}, ${p.done ? "done" : "not done yet"}. Open it`}>
              {p.done ? <CircleCheck aria-hidden="true" /> : <CircleDashed aria-hidden="true" />}
              <span className="prereq-chip-title">{p.title}</span>
              {p.layerId !== layerId && <span className="prereq-chip-layer">L{p.layerId}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
