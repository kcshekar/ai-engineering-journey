import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import ProjectsView from "@/components/ProjectsView"
import { getRoadmapLayers } from "@/lib/roadmap-data"
import { getLayerProgressMap } from "@/lib/progress-data"
import { getProjectsByLayer } from "@/lib/loader"

export const metadata = { title: "Projects" }

export default async function ProjectsPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  return <ProjectsView groups={getProjectsByLayer(getRoadmapLayers("ai-engineering"), await getLayerProgressMap(session.user.id))} />
}
