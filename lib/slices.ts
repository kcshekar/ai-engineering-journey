// UX-15: compact item-id sets for focused study slices, e.g. "c301-c304,c309" (docs/plans/quest-map.md).
// Ids are a letter prefix plus a number ("c301"). A range "c301-c304" expands within one prefix.

const ID = /^([a-z]+)(\d+)$/i
/** The widest range a slice may expand, so a hand-typed URL can't make a huge list. */
export const MAX_RANGE = 500
/** The most ids one slice may hold, however many parts it has. */
export const MAX_IDS = 2000

/** "c301-c304, c309,c309" → ["c301","c302","c303","c304","c309"]: expanded, sorted, unique. Bad parts are skipped. */
export function parseSlice(raw: string | null | undefined): string[] {
  if (!raw) return []
  const out = new Set<string>()
  for (const part of raw.replace(/[{}[\]\s]/g, "").split(",")) {
    if (!part) continue
    if (out.size >= MAX_IDS) break
    const bits = part.split("-")
    if (bits.length > 2) continue // "a-b-c" is not a range
    const [a, b] = bits
    const ma = ID.exec(a ?? "")
    // A plain id without a number ("intro") is kept as it is; only <letters><digits> ids form ranges.
    if (!ma) { if (b === undefined && /^\w+$/.test(a)) out.add(a.toLowerCase()); continue }
    if (b === undefined) { out.add(a.toLowerCase()); continue }
    const mb = ID.exec(b) ?? ID.exec(`${ma[1]}${b}`) // "c301-304" is allowed too
    if (!mb || mb[1].toLowerCase() !== ma[1].toLowerCase()) continue
    const lo = Math.min(+ma[2], +mb[2]), hi = Math.max(+ma[2], +mb[2])
    if (hi - lo > MAX_RANGE) continue
    const width = ma[2].length
    for (let n = lo; n <= hi && out.size < MAX_IDS; n++) out.add(`${ma[1].toLowerCase()}${String(n).padStart(width, "0")}`)
  }
  return sortIds([...out])
}

/** ["c309","c301","c302","c303"] → "c301-c303,c309". */
export function compressSlice(ids: string[]): string {
  const all = sortIds([...new Set(ids)])
  const sorted = all.map((id) => ID.exec(id)).filter((m): m is RegExpExecArray => !!m)
  const parts: string[] = all.filter((id) => !ID.test(id))
  for (let i = 0; i < sorted.length; ) {
    let j = i
    while (j + 1 < sorted.length && sorted[j + 1][1] === sorted[i][1] && +sorted[j + 1][2] === +sorted[j][2] + 1) j++
    parts.push(j > i ? `${sorted[i][0]}-${sorted[j][0]}` : sorted[i][0])
    i = j + 1
  }
  return parts.join(",")
}

function sortIds(ids: string[]): string[] {
  return ids.sort((x, y) => {
    const a = ID.exec(x), b = ID.exec(y)
    if (!a || !b) return x.localeCompare(y)
    return a[1].localeCompare(b[1]) || +a[2] - +b[2]
  })
}

/** Position of an item in a slice and its neighbours, for "item N of M" and prev/next. */
export function slicePosition(slice: string[], id: string): { index: number; total: number; prev: string | null; next: string | null } | null {
  const i = slice.indexOf(id)
  if (i < 0) return null
  return { index: i + 1, total: slice.length, prev: slice[i - 1] ?? null, next: slice[i + 1] ?? null }
}
