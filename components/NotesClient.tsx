"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, FileText, NotebookPen, Search } from "lucide-react"
import Tabs, { TabPanel } from "./ui/Tabs"
import KindIcon from "./ui/KindIcon"
import EmptyState from "./ui/EmptyState"
import { formatDay } from "@/lib/loader"
import type { ItemKind } from "@/types"

export interface MyNote {
  key: string
  courseId: string
  /** False when the item is no longer in the roadmap (layerId 0, shown without a link). */
  linked: boolean
  /** The whole note as lowercase plain text, for search. */
  search: string
  layerId: number
  layerTitle: string
  title: string
  kind: ItemKind | null
  order: number
  updatedAt: string | null
  snippet: string
  words: number
}

interface LayerNoteCard { layerId: number; title: string; description: string; wordCount: number }

export default function NotesClient({ mine, layerNotes }: { mine: MyNote[]; layerNotes: LayerNoteCard[] }) {
  const [tab, setTab] = useState("mine")
  const [query, setQuery] = useState("")
  const q = query.trim().toLowerCase()
  const shown = q ? mine.filter((n) => n.search.includes(q) || `${n.title} ${n.layerTitle}`.toLowerCase().includes(q)) : mine
  const layerIds = [...new Set(shown.map((n) => n.layerId))]

  return (
    <div className="notes-page">
      <h1 className="section-title"><FileText aria-hidden="true" /> Notes</h1>
      <Tabs className="notes-tabs" tabClassName="notes-tab" idBase="notes" label="Notes views" active={tab} onChange={setTab}
        tabs={[
          { id: "mine", label: <>My notes <span className="notes-tab-count">{mine.length}</span></> },
          { id: "layers", label: <>Layer notes <span className="notes-tab-count">{layerNotes.length}</span></> },
        ]} />

      {tab === "mine" ? (
        <TabPanel idBase="notes" id="mine" focusable={false} className="notes-panel">
          {mine.length === 0 ? (
            <EmptyState icon={<NotebookPen />} title="No notes yet">
              Open any item and write in its Notes tab. Your notes show up here, by layer.
            </EmptyState>
          ) : (
            <>
              <label className="notes-search">
                <Search aria-hidden="true" />
                <span className="sr-only">Search your notes</span>
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your notes" />
              </label>
              <p className="notes-result" role="status">{q ? `${shown.length} of ${mine.length} notes match` : `${mine.length} notes`}</p>
              {q && shown.length === 0 && <p className="notes-nomatch">No notes match &ldquo;{query.trim()}&rdquo;. Try a shorter word.</p>}
              {layerIds.map((id) => {
                const group = shown.filter((n) => n.layerId === id)
                return (
                  <section key={id} className="notes-layer" aria-labelledby={`notes-l${id}`}>
                    <h2 id={`notes-l${id}`} className="notes-layer-title">{id > 0 && <span className="projects-layer-num">L{id}</span>} {group[0].layerTitle}</h2>
                    <ul className="notes-list">
                      {group.map((n) => (
                        <li key={n.key} className="my-note">
                          <div className="my-note-head">
                            {n.kind && <KindIcon kind={n.kind} />}
                            {n.linked
                              ? <Link href={`/layers/${n.layerId}?item=${encodeURIComponent(n.courseId)}&tab=notes`} className="my-note-link">{n.title}</Link>
                              : <span className="my-note-link">{n.title} (item no longer in the roadmap)</span>}
                          </div>
                          <p className="my-note-snippet">{n.snippet}</p>
                          <div className="my-note-meta">
                            <span>{n.words.toLocaleString("en")} words</span>
                            {n.updatedAt && <span>Saved {formatDay(n.updatedAt)}</span>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )
              })}
            </>
          )}
        </TabPanel>
      ) : (
        <TabPanel idBase="notes" id="layers" focusable={false} className="notes-panel">
          <div className="notes-grid">
            {layerNotes.map((note) => (
              <Link key={note.layerId} href={`/notes/${note.layerId}`} className="note-card">
                <div className="card-icon cyan"><FileText /></div>
                <div className="card-name">Layer {note.layerId}: {note.title}</div>
                <div className="card-desc">{note.description}</div>
                <div className="card-link">
                  {note.wordCount > 0 ? `${note.wordCount.toLocaleString("en")} words` : "Empty"} · Read notes <ArrowRight />
                </div>
              </Link>
            ))}
          </div>
        </TabPanel>
      )}
    </div>
  )
}
