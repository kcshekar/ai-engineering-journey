"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import LayerCard from "./LayerCard"
import WeeklyPlan from "./WeeklyPlan"
import QuizSection from "./QuizSection"
import Toast, { useToast } from "./ui/Toast"
import LayerSubNav, { useHideDone } from "./LayerSubNav"
import FocusBar from "./FocusBar"
import { useLocalToday } from "./useLocalToday"
import { sliceStatus } from "@/lib/quest"
import { useRouter } from "next/navigation"
import { api } from "@/lib/api-client"
import {
  getCompletedCount, getRequiredCount, applyItemToggle, makeToggleUndo, getNextOpenItem, getCurrentWeekNum, isHiddenWhenDone, isQuizUnlocked, updateLayerEntry, resolveFailedSave,
} from "@/lib/loader"
import type { Layer, RoadmapProgress, LayerProgressEntry, ItemRef, Stage } from "@/types"

interface Props {
  layer: Layer
  initialProgress: RoadmapProgress
  /** Every item in the roadmap (id, title, layer), for prerequisite chips. */
  itemIndex: ItemRef[]
  /** Item whose drawer opens on load (deep link `?item=`). */
  initialItemId?: string
  /** Drawer tab for that item (`&tab=notes`, from the My notes page). */
  initialTab?: string
  /** A focus slice (UX-13): the item ids, in order, and the map stop it came from. */
  focus?: { ids: string[]; stopId?: string; label: string }
  /** TR-01: stages of this layer that the chosen track makes optional. */
  trackOptional?: { label: string; stages: Stage[] }
}

type Mutate = (lp: LayerProgressEntry) => void
type Write = (lp: LayerProgressEntry) => Promise<boolean>

const FAILED = "Couldn't save your change, so it was undone. Check your connection and try again."

// Keeps `?item=<id>` in the address bar while a drawer is open, so the page can be reloaded or
// bookmarked on that item. replaceState: opening items doesn't pile up Back steps.
function setItemParam(id: string | null) {
  const params = new URLSearchParams(window.location.search)
  if (id) params.set("item", id); else params.delete("item")
  params.delete("tab") // a deep link's tab applies to its first open only
  const query = params.toString()
  window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`)
}

export default function LayerDetailClient({ layer, initialProgress, itemIndex, initialItemId, initialTab, focus, trackOptional }: Props) {
  const router = useRouter()
  const today = useLocalToday() // FX-14: the current week uses your local day, after hydration
  const [focusOnly, setFocusOnly] = useState(true)
  const [progress, setProgress] = useState(initialProgress)
  const { toast, show: showToast, dismiss: dismissToast } = useToast()
  const setSaveError = useCallback((message: string | null) => {
    if (message) showToast({ message, tone: "error" }); else dismissToast()
  }, [showToast, dismissToast])
  // The open item's drawer lives here, so the week plan and prerequisite chips can open items too.
  const [openItemId, setOpenItemId] = useState<string | null>(initialItemId ?? null)
  // The deep link's tab (`&tab=notes`) applies to the first open only.
  const [deepTab, setDeepTab] = useState(initialItemId && initialTab ? { id: initialItemId, tab: initialTab } : undefined)
  // `tab` opens the drawer on that tab (the layer page's checkpoint "answer it in the notes").
  const openItem = useCallback((id: string | null, tab?: string) => {
    setOpenItemId(id); setItemParam(id); setDeepTab(id && tab ? { id, tab } : undefined)
  }, [])
  // Latest rendered progress, read when a save fails later. Writes go through one queue so they
  // reach the server in the order they were made (each toggle writes the whole layer entry).
  const latest = useRef(progress)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  useEffect(() => { latest.current = progress }, [progress])

  const refreshActivity = useCallback(() => {}, [])

  // Show the change at once, then save it. If the save fails, undo it (see resolveFailedSave).
  // It starts from `latest`, not the render's `progress`, so a later call (the toast's Undo, or a quick
  // second click before React re-renders) applies to the current state, not the state it was created in.
  const commit = useCallback((layerId: number, mutate: Mutate, undo: Mutate, write: Write) => {
    const prev = latest.current
    const next = updateLayerEntry(prev, layerId, mutate)
    const entry = next.layerProgress[String(layerId)]
    latest.current = next
    setProgress(next)
    setSaveError(null)
    queue.current = queue.current.then(async () => {
      if (await write(entry)) return
      const { progress: fixed, resync } = resolveFailedSave(latest.current, next, prev, layerId, undo)
      latest.current = fixed
      setProgress(fixed)
      setSaveError(FAILED)
      if (resync && !(await api.saveLayerProgress(layerId, { ...resync }))) {
        setSaveError("Couldn't save your changes. Reload the page when you're back online to see what was stored.")
      }
    })
  }, [setSaveError])

  const handleToggleCourse = useCallback((layerId: number, courseId: string) => {
    const toggle: Mutate = (lp) => applyItemToggle(layer, lp, courseId)
    const before = latest.current.layerProgress[String(layerId)] as LayerProgressEntry | undefined
    const undo: Mutate = makeToggleUndo(layer, before && structuredClone(before), courseId)
    const wasDone = before?.coursesCompleted.includes(courseId) ?? false
    const write: Write = (lp) => api.saveLayerProgress(layerId, { ...lp })
    commit(layerId, toggle, undo, write)
    api.logActivity("complete")
    // DS-06 toast with a 5 s undo. Not while the drawer is open: its own button shows the state, and the
    // toast sits outside the modal dialog, where keyboard and screen-reader users can't reach it.
    // UX-14: when this tick clears the focus stop (the map's rule), offer the way back to it. In the drawer
    // the toast is out of reach, so the focus bar's "Back to the map" button does the job there.
    const doneBefore = before?.coursesCompleted ?? []
    const clearsStop = !wasDone && !!focus?.stopId && focus.ids.includes(courseId)
      && !sliceStatus(layer, focus.ids, doneBefore).cleared && sliceStatus(layer, focus.ids, [...doneBefore, courseId]).cleared
    if (openItemId) return
    if (clearsStop) {
      showToast({ message: "Stop cleared. Every item in this focus is done.", tone: "info", action: { label: "Back to the map", onClick: () => router.push(`/map?stop=${encodeURIComponent(focus!.stopId!)}`) } })
      return
    }
    const title = layer.courses.find((c) => c.id === courseId)?.title ?? "item"
    showToast({
      message: wasDone ? `Unticked: ${title}` : `Done: ${title}`,
      tone: "info",
      action: { label: "Undo", onClick: () => commit(layerId, undo, toggle, write) },
    })
  }, [layer, commit, showToast, openItemId, focus, router])

  const handleSaveDates = useCallback((layerId: number, patch: Record<string, unknown>) => {
    const before = latest.current.layerProgress[String(layerId)] as LayerProgressEntry | undefined
    const old = Object.fromEntries(Object.keys(patch).map((k) => [k, before?.[k as keyof LayerProgressEntry] ?? null]))
    commit(layerId, (lp) => { Object.assign(lp, patch) }, (lp) => { Object.assign(lp, old) },
      () => api.saveLayerProgress(layerId, patch))
  }, [commit])

  const handleSaveCourseTimeline = useCallback((layerId: number, courseId: string, patch: Record<string, unknown>) => {
    const old = latest.current.layerProgress[String(layerId)]?.courseTimelines?.[courseId]
    commit(layerId,
      (lp) => { lp.courseTimelines[courseId] = { ...(lp.courseTimelines[courseId] ?? {}), ...patch } as LayerProgressEntry["courseTimelines"][string] },
      (lp) => { if (old) lp.courseTimelines[courseId] = old; else delete lp.courseTimelines[courseId] },
      () => api.saveCourseTimeline(layerId, courseId, patch))
  }, [commit])

  const handleSaveQuiz = useCallback((score: number) => {
    const before = latest.current.layerProgress[String(layer.id)]
    const old = { quizScore: before?.quizScore ?? null, quizAttempts: before?.quizAttempts ?? 0 }
    commit(layer.id,
      (lp) => { lp.quizScore = score; lp.quizAttempts = (lp.quizAttempts ?? 0) + 1 },
      (lp) => { Object.assign(lp, old) },
      (lp) => api.saveLayerProgress(layer.id, { quizScore: lp.quizScore, quizAttempts: lp.quizAttempts }))
  }, [layer.id, commit])

  const completedCount = getCompletedCount(layer, progress)
  const lpNow = progress.layerProgress[String(layer.id)] as LayerProgressEntry | undefined
  const quizUnlocked   = isQuizUnlocked(layer, progress)
  const [hideDone, setHideDone] = useHideDone()
  const doneIds  = lpNow?.coursesCompleted ?? []
  // In a focus slice, "Next" and the progress use the map's rule (sliceStatus).
  const slice = focus ? sliceStatus(layer, focus.ids, doneIds) : null
  const nextItem = slice ? slice.next : getNextOpenItem(layer, doneIds)

  return (
    <div className="layer-page">
      <Toast toast={toast} onDismiss={dismissToast} />
      {focus && (
        <FocusBar label={focus.label} done={slice!.done} total={slice!.total} cleared={slice!.cleared}
          only={focusOnly} onOnly={setFocusOnly} stopId={focus.stopId} onExit={() => router.replace(`/layers/${layer.id}`)} />
      )}
      <LayerSubNav nextItem={nextItem} onOpenNext={openItem} quizNext={!nextItem && quizUnlocked && lpNow?.quizScore == null}
        hideDone={hideDone} onHideDone={setHideDone} doneCount={layer.courses.filter((c) => isHiddenWhenDone(layer, doneIds, c)).length} />
      <LayerCard
        layer={layer}
        progress={progress}
        onToggleCourse={handleToggleCourse}
        onActivity={refreshActivity}
        onSaveDates={handleSaveDates}
        onSaveCourseTimeline={handleSaveCourseTimeline}
        itemIndex={itemIndex}
        openItemId={openItemId}
        onOpenItem={openItem}
        hideDone={hideDone}
        initialTab={deepTab}
        focusIds={focus?.ids}
        trackOptional={trackOptional}
        focusOnly={focusOnly}
      />
      <WeeklyPlan weeklyPlan={layer.weeklyPlan} currentWeek={today ? getCurrentWeekNum(layer, lpNow, today) : progress.currentWeek}
        courses={layer.courses} completedIds={lpNow?.coursesCompleted ?? []} onOpenItem={openItem} />
      <QuizSection
        quiz={layer.quiz}
        isUnlocked={quizUnlocked}
        completedCount={completedCount}
        totalCourses={getRequiredCount(layer)}
        layerId={layer.id}
        quizScore={lpNow?.quizScore ?? null}
        quizAttempts={lpNow?.quizAttempts ?? 0}
        onSaveQuiz={handleSaveQuiz}
      />
    </div>
  )
}
