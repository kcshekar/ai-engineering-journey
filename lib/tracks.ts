// TR-01 tracks (decision 0002): views over the same layers that mark whole layers or stages optional.
import type { Stage } from "@/types"

export interface Track {
  id: string
  label: string
  description: string
  /** Layer id → "all" (the whole layer is optional) or the optional stages. */
  optional: Record<string, "all" | Stage[]>
}

export interface TracksFile { default: string; tracks: Track[] }

export const TRACK_COOKIE = "track"

/** The chosen track, or the file's default when the id is missing or unknown. */
export function pickTrack(file: TracksFile, id: string | undefined | null): Track {
  return file.tracks.find((t) => t.id === id) ?? file.tracks.find((t) => t.id === file.default) ?? file.tracks[0]
}

export function isOptionalStage(track: Track | null | undefined, layerId: number, stage: Stage): boolean {
  const v = track?.optional[String(layerId)]
  return v === "all" || (Array.isArray(v) && v.includes(stage))
}

/** "all" when the whole layer is optional, "some" when some stages are, else "none". */
export function layerOptionality(track: Track | null | undefined, layerId: number): "all" | "some" | "none" {
  const v = track?.optional[String(layerId)]
  return v === "all" ? "all" : Array.isArray(v) && v.length ? "some" : "none"
}
