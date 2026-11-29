import Header from "@/components/Header"
import CommandPalette from "@/components/CommandPalette"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { buildSearchIndex } from "@/lib/search-index"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="main">{children}</main>
      <CommandPalette index={buildSearchIndex(getRoadmapLayers("ai-engineering"))} />
    </>
  )
}
