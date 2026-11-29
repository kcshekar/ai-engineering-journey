import { ThumbsUp, ThumbsDown } from "lucide-react"
import type { Course } from "@/types"

/** UX-18: "Pick this if / Skip if" for an option in a pick-one group. */
export default function PickSkip({ course }: { course: Course }) {
  if (!course.pickIf?.length && !course.skipIf?.length) return null
  return (
    <div className="pick-skip">
      {course.pickIf?.length ? (
        <div className="pick-skip-col pick">
          <span className="pick-skip-label"><ThumbsUp aria-hidden="true" /> Pick this if</span>
          <ul>{course.pickIf.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      ) : null}
      {course.skipIf?.length ? (
        <div className="pick-skip-col skip">
          <span className="pick-skip-label"><ThumbsDown aria-hidden="true" /> Skip if</span>
          <ul>{course.skipIf.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      ) : null}
    </div>
  )
}
