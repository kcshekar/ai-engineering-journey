import { cookies } from "next/headers"
import tracksFile from "@/data/roadmaps/ai-engineering/tracks.json"
import { pickTrack, TRACK_COOKIE, type Track, type TracksFile } from "./tracks.ts"

export const TRACKS = tracksFile as TracksFile

/** The learner's track from the `track` cookie (server only); no cookie means the default (Full). */
export async function getTrack(): Promise<Track> {
  return pickTrack(TRACKS, (await cookies()).get(TRACK_COOKIE)?.value)
}
