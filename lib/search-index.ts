// UX-10: what the command palette can jump to, built from the roadmap JSON (no DB). Kept lean: it ships to every page.
import type { Layer } from "@/types"

export type PaletteKind = "page" | "layer" | "item" | "term" | "note"

export interface PaletteEntry {
  kind: PaletteKind
  title: string
  /** Second line: where it lives. */
  sub: string
  href: string
  /** Item id, so the palette can add "your notes" entries for items that have notes. */
  itemId?: string
}

export function buildSearchIndex(layers: Layer[]): PaletteEntry[] {
  const pages: PaletteEntry[] = [
    { kind: "page", title: "Dashboard", sub: "Resume, stats and activity", href: "/" },
    { kind: "page", title: "Map", sub: "Quest map of every stage", href: "/map" },
    { kind: "page", title: "Layers", sub: "All layers", href: "/layers" },
    { kind: "page", title: "Notes", sub: "Your notes and layer notes", href: "/notes" },
    { kind: "page", title: "Projects", sub: "Every build and its evidence", href: "/projects" },
    { kind: "page", title: "Skills", sub: "Skills you can prove, by track", href: "/skills" },
    { kind: "page", title: "Review", sub: "Spaced review of terms and quiz questions", href: "/review" },
  ]
  const out = [...pages]
  for (const l of [...layers].sort((a, b) => a.id - b.id)) {
    out.push({ kind: "layer", title: `Layer ${l.id}: ${l.title}`, sub: l.description, href: `/layers/${l.id}` })
    for (const c of [...l.courses].sort((a, b) => a.order - b.order)) {
      out.push({ kind: "item", title: c.title, sub: `Layer ${l.id} · ${c.platform || c.kind || "item"}`, href: `/layers/${l.id}?item=${encodeURIComponent(c.id)}`, itemId: c.id })
    }
    for (const t of l.mustKnow ?? []) {
      out.push({ kind: "term", title: t.term, sub: `Layer ${l.id} · ${t.oneLiner}`, href: `/layers/${l.id}#${termAnchor(l.id, t.term)}` })
    }
  }
  return out
}

/** Anchor id of a Must-know term on its layer page (LayerCard renders the same id). */
export function termAnchor(layerId: number, term: string): string {
  return `term-${layerId}-${term.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`
}

/**
 * Ranks entries for a query: every word must appear in the title or second line; a title that starts
 * with the query ranks first, then title matches, then the rest. Original order breaks ties.
 */
export function searchPalette(entries: PaletteEntry[], query: string, limit = 40): PaletteEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) return entries.filter((e) => e.kind === "page" || e.kind === "note").slice(0, limit)
  const words = q.split(/\s+/)
  const scored: { e: PaletteEntry; s: number; i: number }[] = []
  entries.forEach((e, i) => {
    const title = e.title.toLowerCase()
    const hay = `${title} ${e.sub.toLowerCase()}`
    if (!words.every((w) => hay.includes(w))) return
    const s = title.startsWith(q) ? 0 : title.includes(q) ? 1 : words.every((w) => title.includes(w)) ? 2 : 3
    scored.push({ e, s, i })
  })
  return scored.sort((a, b) => a.s - b.s || a.i - b.i).slice(0, limit).map((x) => x.e)
}
