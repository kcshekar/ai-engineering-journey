"use client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence } from "framer-motion"
import { BookOpen, FileText, Hash, Layers, Lightbulb, Navigation, Search } from "lucide-react"
import Modal from "./ui/Modal"
import { api } from "@/lib/api-client"
import { searchPalette, type PaletteEntry, type PaletteKind } from "@/lib/search-index"

const KIND_ICON: Record<PaletteKind, React.ElementType> = { page: Navigation, layer: Layers, item: BookOpen, term: Lightbulb, note: FileText }
const KIND_LABEL: Record<PaletteKind, string> = { page: "Page", layer: "Layer", item: "Item", term: "Term", note: "Your note" }

/** Other parts of the app (the header button) open the palette with this event. */
export const OPEN_PALETTE = "open-command-palette"

function typingIn(t: EventTarget | null) {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || !!el.closest(".monaco-editor"))
}

const SHORTCUTS: [string, string][] = [
  ["Ctrl/⌘ + K", "Open the command palette (not while a drawer is open)"],
  ["?", "Show these shortcuts"],
  ["Esc", "Close a drawer or dialog"],
  ["Ctrl/⌘ + S", "Save notes and code (item drawer)"],
  ["Ctrl/⌘ + Enter", "Run your Python (item drawer)"],
  ["← → Home End", "Move between tabs"],
  ["↑ ↓ Enter", "Pick a result in the palette"],
  ["Space", "Show the answer (Review page)"],
  ["1 2 3 4", "Rate a card: Again, Hard, Good, Easy (Review page)"],
]

/** UX-10: Ctrl/Cmd+K command palette (ARIA combobox and listbox) and the "?" shortcut sheet. */
export default function CommandPalette({ index }: { index: PaletteEntry[] }) {
  const router = useRouter()
  const [open, setOpen] = useState<"palette" | "keys" | null>(null)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const [notes, setNotes] = useState<PaletteEntry[]>([])
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()

  const openPalette = useCallback(() => {
    setQuery(""); setActive(0); setOpen("palette")
    // Items you wrote notes on, from the same metadata the layer page uses.
    api.getAllCourseMetas().then((m) => {
      const withNotes = new Set(Object.entries(m as Record<string, { hasNotes?: boolean }>).filter(([, v]) => v?.hasNotes).map(([k]) => k))
      setNotes(index.filter((e) => e.kind === "item" && e.itemId && withNotes.has(e.itemId))
        .map((e) => ({ ...e, kind: "note", sub: `Your notes · ${e.sub}`, href: `${e.href}&tab=notes` })))
    }).catch(() => setNotes([]))
  }, [index])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === "k" || e.code === "KeyK")) {
        // Not over an open drawer or dialog: jumping away from there would unmount an item drawer without saving its notes.
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
        e.preventDefault(); openPalette()
      }
      else if (e.key === "?" && !e.metaKey && !e.ctrlKey && !typingIn(e.target)) { e.preventDefault(); setOpen("keys") }
    }
    const onOpen = () => openPalette()
    window.addEventListener("keydown", onKey)
    window.addEventListener(OPEN_PALETTE, onOpen)
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener(OPEN_PALETTE, onOpen) }
  }, [openPalette])

  const results = open === "palette" ? searchPalette([...notes, ...index], query) : []
  const go = (e: PaletteEntry | undefined) => { if (!e) return; setOpen(null); router.push(e.href) }

  function onInputKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.max(0, Math.min(i + 1, results.length - 1))) }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
    else if (e.key === "Home" && e.ctrlKey) { e.preventDefault(); setActive(0) }
    else if (e.key === "Enter") { e.preventDefault(); go(results[active]) }
  }

  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" })
  }, [active, listId])

  return (
    <AnimatePresence>
      {open === "palette" && (
        <Modal key="palette" className="palette" labelledBy={`${listId}-title`} onClose={() => setOpen(null)} initialFocus={input}>
          <h2 id={`${listId}-title`} className="sr-only">Command palette</h2>
          <label className="palette-search">
            <Search aria-hidden="true" />
            <span className="sr-only">Search items, layers, terms and notes</span>
            <input ref={input} type="text" role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
              aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
              value={query} placeholder="Jump to an item, layer, term or note…"
              onChange={(e) => { setQuery(e.target.value); setActive(0) }} onKeyDown={onInputKey} />
            <kbd className="palette-kbd">Esc</kbd>
          </label>
          <ul id={listId} role="listbox" aria-label="Results" className="palette-list">
            {results.length === 0 && <li className="palette-empty" role="presentation">No matches. Try one word.</li>}
            {results.map((r, i) => {
              const Icon = KIND_ICON[r.kind]
              return (
                <li key={`${r.kind}-${r.href}`} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                  className={`palette-option ${i === active ? "active" : ""}`}
                  onMouseMove={() => setActive(i)} onClick={() => go(r)}>
                  <span className={`palette-icon kind-${r.kind}`} aria-hidden="true"><Icon /></span>
                  <span className="palette-text">
                    <span className="palette-title">{r.title}</span>
                    <span className="palette-sub">{r.sub}</span>
                  </span>
                  <span className="palette-kind">{KIND_LABEL[r.kind]}</span>
                </li>
              )
            })}
          </ul>
          <p className="palette-foot" aria-hidden="true"><Hash /> ↑↓ to move · Enter to open · ? for shortcuts</p>
        </Modal>
      )}
      {open === "keys" && (
        <Modal key="keys" className="shortcut-sheet" labelledBy="shortcut-title" onClose={() => setOpen(null)}>
          <h2 id="shortcut-title" className="shortcut-title">Keyboard shortcuts</h2>
          <dl className="shortcut-list">
            {SHORTCUTS.map(([k, v]) => (
              <div key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>
            ))}
          </dl>
          <button type="button" className="panel-btn" onClick={() => setOpen(null)}>Close</button>
        </Modal>
      )}
    </AnimatePresence>
  )
}
