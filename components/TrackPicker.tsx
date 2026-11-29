"use client"

import { useId, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Route } from "lucide-react"
import { TRACK_COOKIE, type Track } from "@/lib/tracks"

/**
 * TR-01: choose a track. The choice is a cookie (one year), so server pages render the right
 * required/optional split straight away; nothing is stored in the database.
 */
export default function TrackPicker({ tracks, current }: { tracks: Pick<Track, "id" | "label" | "description">[]; current: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const id = useId()
  const desc = tracks.find((t) => t.id === current)?.description
  return (
    <div className="track-picker" aria-busy={pending}>
      <label htmlFor={id} className="track-picker-label"><Route aria-hidden="true" /> Track</label>
      <select id={id} value={current} aria-describedby={`${id}-desc`}
        onChange={(e) => {
          const secure = location.protocol === "https:" ? "; secure" : ""
          document.cookie = `${TRACK_COOKIE}=${encodeURIComponent(e.target.value)}; path=/; max-age=31536000; samesite=lax${secure}`
          start(() => router.refresh())
        }}>
        {tracks.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      <p id={`${id}-desc`} className="track-picker-desc">{desc}</p>
    </div>
  )
}
