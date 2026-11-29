import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { courseMeta } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { sql } from "drizzle-orm"
import { badRequest, readBody, isObject, courseIdOf, invalidFields, COURSE_META_FIELDS } from "@/lib/api-input"


export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = session.user.id

  const body = await readBody(req)
  const courseId = courseIdOf(body?.courseId)
  const patch = body?.patch
  if (!courseId || !isObject(patch)) return badRequest("courseId and a patch object are required")
  const wrong = invalidFields(COURSE_META_FIELDS, patch)
  if (wrong.length) return badRequest(`invalid patch fields: ${wrong.join(", ")}`)
  const id = `${userId}-${courseId}`
  // Full UTC timestamp, so the dashboard can tell which item was opened last on the same day (UX-01).
  // Older rows hold a bare "YYYY-MM-DD"; both sort correctly as strings.
  const now = new Date().toISOString()

  const existing = await db.select().from(courseMeta).where(eq(courseMeta.id, id)).then((r) => r[0])

  if (existing) {
    const setObj: Record<string, unknown> = { lastEngaged: now }
    for (const [k, v] of Object.entries(patch)) {
      if (v === "__inc__") {
        const colMap: Record<string, unknown> = {
          views:    sql`${courseMeta.views} + 1`,
          codeRuns: sql`${courseMeta.codeRuns} + 1`,
        }
        if (colMap[k]) setObj[k] = colMap[k]
      } else {
        setObj[k] = v
      }
    }
    await db.update(courseMeta).set(setObj as never).where(eq(courseMeta.id, id))
  } else {
    const vals: Record<string, unknown> = { id, userId, courseId, lastEngaged: now, views: 0, noteChars: 0, codeChars: 0, codeRuns: 0, hasNotes: false, hasCode: false }
    for (const [k, v] of Object.entries(patch)) {
      vals[k] = v === "__inc__" ? 1 : v
    }
    await db.insert(courseMeta).values(vals as never)
  }

  const updated = await db.select().from(courseMeta).where(eq(courseMeta.id, id)).then((r) => r[0])
  return NextResponse.json(updated)
}
