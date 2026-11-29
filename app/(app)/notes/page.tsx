import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { notes } from "@/lib/db/schema"
import { and, eq, ne } from "drizzle-orm"
import NotesClient, { type MyNote } from "@/components/NotesClient"
import { getLayerNotes } from "@/lib/notes-data"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { noteSnippet } from "@/lib/loader"

export const metadata = { title: "Notes" }

// UX-03: "My notes" (what you typed in the item drawers, from the DB) first; the repo's layer notes are a tab.
export default async function NotesPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const rows = await db.select().from(notes).where(and(eq(notes.userId, session.user.id), ne(notes.content, "")))
  const layers = getRoadmapLayers("ai-engineering")
  const where = new Map(layers.flatMap((l) => l.courses.map((c) => [c.id, { layer: l, item: c }] as const)))

  // A note whose item is no longer in the roadmap still shows, under "Unlinked notes" (layerId 0, no link).
  const mine: MyNote[] = rows
    .filter((r) => (r.content ?? "").trim())
    .map((r) => {
      const found = where.get(r.courseId)
      const text = r.content ?? ""
      return {
        key: `${r.layerId}-${r.courseId}`, courseId: r.courseId,
        layerId: found ? found.layer.id : 0, layerTitle: found ? found.layer.title : "Unlinked notes",
        title: found ? found.item.title : r.courseId, kind: found?.item.kind ?? null, linked: !!found,
        order: found?.item.order ?? 0, updatedAt: r.updatedAt ?? null,
        snippet: noteSnippet(text), search: noteSnippet(text, Infinity).toLowerCase(), words: text.split(/\s+/).filter(Boolean).length,
      }
    })
    // Unlinked notes (layer 0) go last.
    .sort((a, b) => (a.layerId || 99) - (b.layerId || 99) || a.order - b.order)

  const layerNotes = getLayerNotes("ai-engineering").map(({ layerId, title, description, wordCount }) => ({ layerId, title, description, wordCount }))

  return <NotesClient mine={mine} layerNotes={layerNotes} />
}
