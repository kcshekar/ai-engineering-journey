import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { notes } from "@/lib/db/schema"
import { eq, and } from "drizzle-orm"
import { badRequest, readBody, layerIdOf, courseIdOf, contentOf, activityDayOf } from "@/lib/api-input"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = session.user.id

  const { searchParams } = new URL(req.url)
  const courseId = courseIdOf(searchParams.get("courseId"))
  const layerId  = layerIdOf(searchParams.get("layerId"))
  if (!courseId || !layerId) return badRequest("courseId and layerId are required")

  const row = await db.select().from(notes).where(
    and(eq(notes.userId, userId), eq(notes.layerId, layerId), eq(notes.courseId, courseId))
  ).then((r) => r[0])

  return NextResponse.json({ content: row?.content ?? "" })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = session.user.id

  const body = await readBody(req)
  const courseId = courseIdOf(body?.courseId)
  const layerId  = layerIdOf(body?.layerId)
  const content  = contentOf(body?.content)
  if (!courseId || !layerId || content === null) return badRequest("courseId, layerId and content (a string up to 200 KB) are required")
  const id = `${userId}-${layerId}-${courseId}`
  // The learner's local day (sent by the client, checked to be within a day of UTC), not the server's UTC day.
  const updatedAt = activityDayOf(body?.date)

  await db.insert(notes)
    .values({ id, userId, layerId, courseId, content, updatedAt })
    .onConflictDoUpdate({ target: notes.id, set: { content, updatedAt } })

  return NextResponse.json({ ok: true })
}
