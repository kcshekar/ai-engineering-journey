import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import SkillsView from "@/components/SkillsView"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { getLayerProgressMap } from "@/lib/progress-data"
import { buildSkillMatrix } from "@/lib/skills"
import { TRACKS } from "@/lib/track-server"

export const metadata = { title: "Skills" }

// TR-03: the job-skill matrix and "skills I can prove".
export default async function SkillsPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const rows = buildSkillMatrix(getRoadmapLayers("ai-engineering"), await getLayerProgressMap(session.user.id), TRACKS.tracks)
  const tracks = TRACKS.tracks.filter((t) => t.id !== TRACKS.default).map(({ id, label }) => ({ id, label }))
  return <SkillsView rows={rows} tracks={tracks} />
}
