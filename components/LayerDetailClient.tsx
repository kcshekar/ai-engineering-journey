"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import LayerCard from "./LayerCard"
import WeeklyPlan from "./WeeklyPlan"
import QuizSection from "./QuizSection"
import Toast, { useToast } from "./ui/Toast"
import LayerSubNav, { useHideDone } from "./LayerSubNav"
import { api } from "@/lib/api-client"
import {
  getCompletedCount, getRequiredCount, applyItemToggle, makeToggleUndo, getNextOpenItem, isHiddenWhenDone, isQuizUnlocked, updateLayerEntry, resolveFailedSave,
} from "@/lib/loader"
import type { Layer, RoadmapProgress, LayerProgressEntry, ItemRef } from "@/types"

interface Props {
  layer: Layer
  initialProgress: RoadmapProgress
  /** Every item in the roadmap (id, title, layer), for prerequisite chips. */
  itemIndex: ItemRef[]
  /** Item whose drawer opens on load (deep link `?item=`). */
  initialItemId?: string
}

type Mutate = (lp: LayerProgressEntry) => void
type Write = (lp: LayerProgressEntry) => Promise<boolean>

const FAILED = "Couldn't save your change, so it was undone. Check your connection and try again."

// Keeps `?item=<id>` in the address bar while a drawer is open, so the page can be reloaded or
// bookmarked on that item. replaceState: opening items doesn't pile up Back steps.
function setItemParam(id: string | null) {
  const params = new URLSearchParams(window.location.search)
  if (id) params.set("item", id); else params.delete("item")
  const query = params.toString()
  window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`)
}

export default function LayerDetailClient({ layer, initialProgress, itemIndex, initialItemId }: Props) {
  const [progress, setProgress] = useState(initialProgress)
  const { toast, show: showToast, dismiss: dismissToast } = useToast()
  const setSaveError = useCallback((message: string | null) => {
    if (message) showToast({ message, tone: "error" }); else dismissToast()
  }, [showToast, dismissToast])
  // The open item's drawer lives here, so the week plan and prerequisite chips can open items too.
  const [openItemId, setOpenItemId] = useState<string | null>(initialItemId ?? null)
  const openItem = useCallback((id: string | null) => { setOpenItemId(id); setItemParam(id) }, [])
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
    if (openItemId) return
    const title = layer.courses.find((c) => c.id === courseId)?.title ?? "item"
    showToast({
      message: wasDone ? `Unticked: ${title}` : `Done: ${title}`,
      tone: "info",
      action: { label: "Undo", onClick: () => commit(layerId, undo, toggle, write) },
    })
  }, [layer, commit, showToast, openItemId])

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
  const nextItem = getNextOpenItem(layer, doneIds)

  return (
    <div className="layer-page">
      <Toast toast={toast} onDismiss={dismissToast} />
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
      />
      <WeeklyPlan weeklyPlan={layer.weeklyPlan} currentWeek={progress.currentWeek}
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
