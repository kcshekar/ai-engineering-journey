"use client"

import React, { useState, useEffect, useCallback, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Check, ExternalLink, Clock, Monitor, BookOpen, FileText, Play, Pencil, X, AlertTriangle, AlertCircle, Lightbulb,
  Hammer, Star, ChevronDown, Compass, Trophy, Target, Layers as LayersIcon, BadgeCheck,
} from "lucide-react"
import ProgressBar from "./ProgressBar"
import KindIcon from "./ui/KindIcon"
import StageChip from "./ui/StageChip"
import { fadeUp, staggerList } from "@/lib/motion"
import CoursePanel from "./CoursePanel"
import PrereqChips, { type PrereqLink } from "./PrereqChips"
import PickSkip from "./PickSkip"
import ItemFilters, { NO_FILTERS, filtersActive, matchesFilters, type Filters } from "./ItemFilters"
import { useRouter } from "next/navigation"
import { useLocalToday } from "./useLocalToday"
import { slicePosition } from "@/lib/slices"
import { api } from "@/lib/api-client"
import { getLayerDeadline, getDeadlineStatus, getCourseTimeline, getCourseWeekNum, countDoneUnits, getRequiredCount, getLayerHours, isLayerWorkDone, isHiddenWhenDone, formatDay } from "@/lib/loader"
import { layerExcellence } from "@/lib/mechanics"
import { termAnchor } from "@/lib/search-index"
import type { Layer, RoadmapProgress, LayerProgressEntry, CourseMetaEntry, Course, Stage, ItemRef } from "@/types"


function engagementLevel(meta: CourseMetaEntry | undefined) {
  if (!meta) return 0
  const { views = 0, hasNotes, hasCode, codeRuns = 0 } = meta
  if (hasNotes && hasCode && codeRuns > 0) return 4
  if (hasNotes && hasCode) return 3
  if (hasNotes || hasCode) return 2
  if (views > 0) return 1
  return 0
}

const LEVEL_BORDER: Record<number, string> = {
  0: "transparent",
  1: "rgba(148,163,184,0.25)",
  2: "var(--amber)",
  3: "var(--cyan)",
  4: "var(--accent)",
}
const LEVEL_LABEL: Record<number, string> = {
  1: "Viewed", 2: "In progress", 3: "Notes + Code", 4: "Well studied",
}

function fmt(dateStr: string | null) {
  if (!dateStr) return null
  const [y, m, d] = dateStr.split("-")
  return new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

function CourseTimeline({
  layer, layerProgress, courseId, onSave,
}: {
  layer: Layer
  layerProgress: LayerProgressEntry | undefined
  courseId: string
  onSave: (courseId: string, patch: Record<string, string | null>) => void
}) {
  const [editing, setEditing] = useState(false)
  const startRef = useRef<HTMLInputElement>(null)
  const { startDate, endDate, isCustom } = getCourseTimeline(layer, layerProgress, courseId)
  const weekNum = getCourseWeekNum(layer, courseId)

  function commit(s: string, e: string) {
    setEditing(false)
    onSave(courseId, { startDate: s || null, endDate: e || null })
  }
  function clear() { onSave(courseId, { startDate: null, endDate: null }) }

  if (editing) {
    return (
      <div className="course-timeline editing" onClick={(e) => e.stopPropagation()}>
        <input ref={startRef} type="date" className="deadline-input" aria-label="Start date" defaultValue={startDate || ""} autoFocus />
        <span className="deadline-sep">→</span>
        <input type="date" className="deadline-input" aria-label="End date" defaultValue={endDate || ""} />
        <button className="course-tl-save" onClick={(e) => {
          e.stopPropagation()
          const inputs = (e.currentTarget.closest(".course-timeline") as HTMLElement).querySelectorAll("input")
          commit((inputs[0] as HTMLInputElement).value, (inputs[1] as HTMLInputElement).value)
        }}>✓</button>
        <button className="course-tl-cancel" onClick={(e) => { e.stopPropagation(); setEditing(false) }}>✕</button>
      </div>
    )
  }

  return (
    <div className="course-timeline" onClick={(e) => e.stopPropagation()}>
      {startDate ? (
        <>
          <span className={`course-tl-dates ${isCustom ? "custom" : "auto"}`}>
            {fmt(startDate)} → {fmt(endDate)}
          </span>
          {!isCustom && weekNum && <span className="course-tl-week">Wk {weekNum}</span>}
          <button className="course-tl-edit" onClick={() => setEditing(true)} title="Edit dates"><Pencil size={10} /></button>
          {isCustom && <button className="deadline-clear" onClick={clear} title="Reset to auto"><X size={10} /></button>}
        </>
      ) : (
        <button className="course-tl-unset" onClick={() => setEditing(true)}>
          {layerProgress?.startedDate ? `Wk ${weekNum ?? "?"} — set dates` : "Set layer start first"}
          <Pencil size={10} />
        </button>
      )}
    </div>
  )
}

function HoursChip({ layer }: { layer: Layer }) {
  const { required, optional } = getLayerHours(layer)
  if (!required && !optional) return null
  return (
    <div className="hours-chip" title="Estimated study time">
      <Clock size={13} />
      {required > 0 && <span>~{required}h core</span>}
      {optional > 0 && <span className="hours-chip-optional">+{optional}h optional</span>}
    </div>
  )
}

function MustKnowCard({ layer }: { layer: Layer }) {
  const terms = layer.mustKnow ?? []
  if (!terms.length) return null
  return (
    <section className="must-know" aria-labelledby={`must-know-${layer.id}`}>
      <div className="must-know-head">
        <h3 id={`must-know-${layer.id}`}><Lightbulb size={16} /> Must know</h3>
        <span className="must-know-count">{terms.length} terms</span>
      </div>
      <ul className="must-know-grid">
        {terms.map((t) => (
          <li key={t.term} id={termAnchor(layer.id, t.term)} className="must-know-term">
            <span className="must-know-name">{t.term}</span>
            <p>{t.oneLiner}</p>
            {t.misconception && (
              <details className="must-know-trap">
                <summary>Common trap</summary>
                <p>{t.misconception}</p>
              </details>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

const STAGES: { id: Stage; label: string }[] = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
]
const PRICE_LABEL = { free: "Free", freemium: "Freemium", paid: "Paid" } as const

/** appliesTo ids are project slugs: "nuraknect" → "NuraKnect", "work-platform" → "Work platform". */
const APPLIES_LABEL: Record<string, string> = { nuraknect: "NuraKnect" }
function appliesLabel(id: string) {
  const s = id.replace(/-/g, " ")
  return APPLIES_LABEL[id] ?? s.charAt(0).toUpperCase() + s.slice(1)
}

function fmtHours(h: number) {
  return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1).replace(/\.0$/, "")}h`
}

interface ItemCardProps {
  course: Course
  layer: Layer
  layerProgress: LayerProgressEntry | undefined
  meta: CourseMetaEntry | undefined
  prereqsOf: (course: Course) => PrereqLink[]
  onPickPrereq: (p: PrereqLink) => void
  onToggle: (courseId: string) => void
  onOpen: (course: Course) => void
  onSaveTimeline: (courseId: string, patch: Record<string, string | null>) => void
  compact?: boolean
  /** Highlighted as part of the focus slice while "Show all" is on. */
  inFocus?: boolean
  /** Filter the layer by this skill (UX-11). */
  onSkill?: (skill: string) => void
}

function ItemCard({ course, layer, layerProgress, meta, prereqsOf, onPickPrereq, onToggle, onOpen, onSaveTimeline, compact, inFocus, onSkill }: ItemCardProps) {
  const doneIds = layerProgress?.coursesCompleted ?? []
  const done  = doneIds.includes(course.id)
  const level = done ? 5 : engagementLevel(meta)
  const borderColor = done ? undefined : LEVEL_BORDER[level]
  const optional = course.track === "optional"
  // UX-07: prerequisites not done yet, as chips that open them (any layer; ids are unique per roadmap).
  const missing = prereqsOf(course).filter((p) => !p.done)

  return (
    <motion.div
      className={`course-card ${done ? "completed" : ""} ${level > 0 && !done ? `engaged-${level}` : ""} ${optional ? "is-optional" : ""} ${compact ? "is-compact" : ""} ${inFocus ? "in-focus" : ""}`}
      style={borderColor ? { borderLeftColor: borderColor, borderLeftWidth: 3 } : undefined}
      variants={fadeUp}
    >
      <button
        className="course-checkbox"
        onClick={(e) => { e.stopPropagation(); onToggle(course.id) }}
        role="checkbox"
        aria-checked={done}
        aria-label={`Done: ${course.title}`}
      >
        <Check />
      </button>

      {/* The whole card opens the item for mouse users; the title button is the keyboard and screen-reader way in.
          A role="button" wrapper is avoided because the card also holds the date controls. */}
      <div className="course-info course-info-clickable" onClick={() => onOpen(course)}>
        <div className="course-title-row">
          {course.kind && <KindIcon kind={course.kind} />}
          <button type="button" id={`item-open-${course.id}`} className="course-title course-title-btn" onClick={(e) => { e.stopPropagation(); onOpen(course) }}>
            {course.title}
          </button>
          {course.recommended && <span className="badge-star" title="Recommended"><Star size={11} /> Top pick</span>}
        </div>
        <div className="course-meta">
          <span className="course-meta-item"><Monitor />{course.platform}</span>
          {course.hours ? (
            <span className="course-meta-item"><Clock />{fmtHours(course.hours)}</span>
          ) : (
            <span className="course-meta-item"><Clock />{course.duration}</span>
          )}
          {course.videos && <span className="course-meta-item"><BookOpen />{course.videos} videos</span>}
          {course.price
            ? <span className={`badge-price price-${course.price}`}>{PRICE_LABEL[course.price]}</span>
            : <span className="course-meta-item">{course.cost}</span>}
          {optional && <span className="badge-optional">Optional</span>}
          {!done && level > 0 && <span className={`engage-badge engage-level-${level}`}>{LEVEL_LABEL[level]}</span>}
          {meta?.hasNotes && <span className="engage-badge engage-detail"><FileText size={10} /> Notes</span>}
          {meta?.codeRuns && meta.codeRuns > 0 && <span className="engage-badge engage-detail"><Play size={10} /> {meta.codeRuns} run{meta.codeRuns !== 1 ? "s" : ""}</span>}
          {meta?.challengePassed && <span className="engage-badge engage-passed"><BadgeCheck size={10} aria-hidden="true" /> Challenge passed</span>}
        </div>
        {!compact && <div className="course-why">{course.why}</div>}
        <PickSkip course={course} />
        {missing.length > 0 && !done && (
          <PrereqChips items={missing} layerId={layer.id} onPick={onPickPrereq} />
        )}
        {course.skills && course.skills.length > 0 && !compact && (
          <div className="skill-tags">{course.skills.map((s) => (
            <button key={s} type="button" className="skill-tag skill-tag-btn" onClick={(e) => { e.stopPropagation(); onSkill?.(s) }}
              aria-label={`Show items that teach ${s}`}>{s}</button>
          ))}</div>
        )}
        {course.kind === "project" && course.keep && course.keep.length > 0 && (
          <div className="project-keep">
            <span className="project-keep-label">Keep as evidence</span>
            <ul>{course.keep.map((k) => <li key={k}>{k}</li>)}</ul>
          </div>
        )}
        {!compact && (
          <CourseTimeline layer={layer} layerProgress={layerProgress} courseId={course.id} onSave={onSaveTimeline} />
        )}
      </div>

      <div className="course-actions">
        <button className="course-notes-btn" onClick={() => onOpen(course)} title="Notes & Practice" aria-label={`Notes and practice for ${course.title}`}>
          <FileText size={14} />
        </button>
        <a href={course.url} className="course-link" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
          Open <ExternalLink />
        </a>
      </div>
    </motion.div>
  )
}

function StartHere({ text }: { text?: string }) {
  if (!text) return null
  return <div className="start-here"><Compass size={15} /><span><strong>Start here:</strong> {text}</span></div>
}

function OutcomesPanel({ layer, complete }: { layer: Layer; complete: boolean }) {
  const outcomes = layer.outcomes ?? []
  if (!outcomes.length && !layer.portfolioProof) return null
  return (
    <section className={`outcomes-panel ${complete ? "is-complete" : ""}`} aria-label="Layer outcomes">
      <div className="outcomes-head">
        {complete ? <Trophy size={18} /> : <Target size={18} />}
        <h3>{complete ? "You can now…" : "By the end of this layer you can…"}</h3>
      </div>
      {outcomes.length > 0 && <ul className="outcomes-list">{outcomes.map((o) => <li key={o}><Check size={14} />{o}</li>)}</ul>}
      {layer.portfolioProof && (
        <div className="portfolio-proof">
          <div className="portfolio-proof-title">Portfolio proof: {layer.portfolioProof.title}</div>
          <ul>{layer.portfolioProof.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
    </section>
  )
}

interface Props {
  layer: Layer
  progress: RoadmapProgress
  onToggleCourse: (layerId: number, courseId: string) => void
  onActivity: () => void
  onSaveDates: (layerId: number, patch: Record<string, unknown>) => void
  onSaveCourseTimeline: (layerId: number, courseId: string, patch: Record<string, unknown>) => void
  // Items from every layer, so prerequisite hints can name items in earlier layers.
  itemIndex?: ItemRef[]
  /** The item whose drawer is open (owned by LayerDetailClient, so other sections can open items). */
  openItemId: string | null
  onOpenItem: (id: string | null, tab?: string) => void
  /** Hide ticked items and finished pick groups (UX-05, set in the sub-nav). */
  hideDone?: boolean
  /** The drawer tab for the deep-linked item. */
  initialTab?: { id: string; tab: string }
  /** UX-13 focus slice ids (in order); with focusOnly, only these items show. */
  focusIds?: string[]
  focusOnly?: boolean
  /** TR-01: stages the chosen track makes optional, with the track's name. */
  trackOptional?: { label: string; stages: Stage[] }
}

export default function LayerCard({ layer, progress, onToggleCourse, onActivity, onSaveDates, onSaveCourseTimeline, itemIndex, openItemId, onOpenItem, hideDone = false, initialTab, focusIds, focusOnly = false, trackOptional }: Props) {
  const focusSet = focusIds?.length ? new Set(focusIds) : null
  const router = useRouter()
  const today = useLocalToday() // FX-14: days left use your local day, after hydration
  const openCourse = layer.courses.find((c) => c.id === openItemId) ?? null
  const [courseMetas, setCourseMetas]     = useState<Record<string, CourseMetaEntry>>({})
  const [editingStart, setEditingStart]   = useState(false)
  const [editingDeadline, setEditingDeadline] = useState(false)
  const startInputRef    = useRef<HTMLInputElement>(null)
  const deadlineInputRef = useRef<HTMLInputElement>(null)

  const layerProgress = progress.layerProgress[String(layer.id)] as LayerProgressEntry | undefined
  const deadline = getLayerDeadline(layer, layerProgress)
  const isCustomDeadline = !!layerProgress?.deadline
  // A finished layer has no deadline pressure, so hide the countdown and the overdue banner.
  const layerDone = !!layerProgress?.completed || isLayerWorkDone(layer, layerProgress?.coursesCompleted ?? [])
  const { daysRemaining, status: deadlineStatus } = layerDone
    ? { daysRemaining: null, status: "none" as const }
    : today ? getDeadlineStatus(deadline, today) : { daysRemaining: null, status: "none" as const }
  const refById = new Map((itemIndex ?? layer.courses.map((c) => ({ id: c.id, title: c.title, layerId: layer.id }))).map((r) => [r.id, r]))
  const doneEverywhere = new Set(Object.values(progress.layerProgress).flatMap((lp) => (lp as LayerProgressEntry).coursesCompleted ?? []))
  const prereqsOf = (course: Course): PrereqLink[] =>
    (course.prereqs ?? []).flatMap((id) => { const r = refById.get(id); return r ? [{ ...r, done: doneEverywhere.has(id) }] : [] })
  // A prerequisite in this layer opens in the drawer; one in another layer opens on its own page.
  const pickPrereq = (p: PrereqLink) => {
    if (p.layerId === layer.id) onOpenItem(p.id)
    else router.push(`/layers/${p.layerId}?item=${encodeURIComponent(p.id)}`)
  }

  useEffect(() => { if (editingStart && startInputRef.current) startInputRef.current.focus() }, [editingStart])
  useEffect(() => { if (editingDeadline && deadlineInputRef.current) deadlineInputRef.current.focus() }, [editingDeadline])

  const refreshMetas = useCallback(() => {
    api.getAllCourseMetas().then((m) => setCourseMetas(m as Record<string, CourseMetaEntry>))
  }, [])
  useEffect(() => { refreshMetas() }, [refreshMetas])

  // Opening an item only opens it. The layer (and its deadline clock) starts on the first tick
  // (applyItemToggle) or when you set a start date yourself.
  // Items ticked while "Hide done" is on; the set belongs to that toggle state and empties when it changes.
  const [kept, setKept] = useState<{ hide: boolean; ids: Set<string> }>({ hide: hideDone, ids: new Set() })
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const keptIds = kept.hide === hideDone ? kept.ids : new Set<string>()
  const toggleKeep = (layerId: number, courseId: string) => {
    if (hideDone || filters.notDone) setKept((k) => ({ hide: hideDone, ids: new Set(k.hide === hideDone ? k.ids : []).add(courseId) }))
    onToggleCourse(layerId, courseId)
  }
  const openCoursePanel = useCallback((course: Course) => onOpenItem(course.id), [onOpenItem])
  const closeCoursePanel = useCallback(() => onOpenItem(null), [onOpenItem])

  return (
    <div className="layer-view">
      <div id="overview" className="layer-overview">
        <div className="layer-header">
          <div className="layer-title-area">
            <h2>Layer {layer.id}: {layer.title}</h2>
            <p>{layer.description}</p>
            <HoursChip layer={layer} />
            {/* UX-08: fields the data had but the page never showed. */}
            {(() => {
            const ex = layerExcellence(layer, progress.layerProgress)
            return (
              <ul className="excellence" aria-label="Completion and excellence">
                <li className={`excellence-step ${ex.completed ? "ok" : ""}`}>{ex.completed ? <Check size={13} aria-hidden="true" /> : null} Core done<span className="sr-only">: {ex.completed ? "met" : "not yet"}</span></li>
                <li className={`excellence-step ${ex.quizOk ? "ok" : ""}`}>{ex.quizOk ? <Check size={13} aria-hidden="true" /> : null} Quiz 90%+{ex.quizScore != null ? ` (last: ${ex.quizScore}%)` : ""}<span className="sr-only">: {ex.quizOk ? "met" : "not yet"}</span></li>
                <li className={`excellence-step ${ex.proofDone ? "ok" : ""}`}>{ex.proofDone ? <Check size={13} aria-hidden="true" /> : null} Projects {ex.projects.done}/{ex.projects.total}<span className="sr-only">: {ex.proofDone ? "met" : "not yet"}</span></li>
                {ex.excellent && <li className="excellence-step excellent"><Trophy size={13} aria-hidden="true" /> Excellent</li>}
              </ul>
            )
          })()}
          {(layer.appliesTo.length > 0 || layerProgress?.completedDate) && (
              <div className="layer-facts">
                {layerProgress?.completedDate && (
                  <span className="layer-completed-on"><Trophy size={13} aria-hidden="true" /> Completed on {formatDay(layerProgress.completedDate)}</span>
                )}
                {layer.appliesTo.length > 0 && (
                  <span className="good-for">
                    <span className="good-for-label">Good for</span>
                    {layer.appliesTo.map((a) => <span key={a} className="good-for-chip">{appliesLabel(a)}</span>)}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="layer-progress-bar">
            <ProgressBar
              label="Core items done"
              value={countDoneUnits(layer, layerProgress?.coursesCompleted ?? [])}
              max={getRequiredCount(layer)}
            />
          </div>
        </div>

        <div className="deadline-row">
          <div className="deadline-field">
            <span className="deadline-field-label">Started</span>
            {editingStart ? (
              <input
                ref={startInputRef}
                type="date"
                aria-label="Layer start date"
                className="deadline-input"
                defaultValue={layerProgress?.startedDate || ""}
                onBlur={(e) => { setEditingStart(false); if (e.target.value) onSaveDates(layer.id, { started: true, startedDate: e.target.value }) }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { setEditingStart(false); if ((e.target as HTMLInputElement).value) onSaveDates(layer.id, { started: true, startedDate: (e.target as HTMLInputElement).value }) }
                  if (e.key === "Escape") setEditingStart(false)
                }}
              />
            ) : (
              <button className="deadline-value" onClick={() => setEditingStart(true)}>
                {layerProgress?.startedDate ? fmt(layerProgress.startedDate) : "Not set"} <Pencil size={11} />
              </button>
            )}
          </div>
          <span className="deadline-sep">→</span>
          <div className="deadline-field">
            <span className="deadline-field-label">Deadline{!isCustomDeadline && deadline ? " (Auto)" : ""}</span>
            {editingDeadline ? (
              <input
                ref={deadlineInputRef}
                type="date"
                aria-label="Layer deadline"
                className="deadline-input"
                defaultValue={deadline || ""}
                onBlur={(e) => { setEditingDeadline(false); if (e.target.value) onSaveDates(layer.id, { deadline: e.target.value }) }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { setEditingDeadline(false); if ((e.target as HTMLInputElement).value) onSaveDates(layer.id, { deadline: (e.target as HTMLInputElement).value }) }
                  if (e.key === "Escape") setEditingDeadline(false)
                }}
              />
            ) : (
              <span className="deadline-value-group">
                <button className="deadline-value" onClick={() => setEditingDeadline(true)}>
                  {deadline ? fmt(deadline) : "Not set"} <Pencil size={11} />
                </button>
                {isCustomDeadline && (
                  <button className="deadline-clear" onClick={() => onSaveDates(layer.id, { deadline: null })} title="Reset to auto">
                    <X size={11} />
                  </button>
                )}
              </span>
            )}
          </div>
          {deadlineStatus !== "none" && (
            <div className={`deadline-badge deadline-${deadlineStatus}`}>
              {deadlineStatus === "overdue" ? `${Math.abs(daysRemaining!)}d overdue` : `${daysRemaining}d left`}
            </div>
          )}
        </div>

        <MustKnowCard layer={layer} />

        {(deadlineStatus === "danger" || deadlineStatus === "overdue") && (
          <div className={`deadline-banner deadline-banner-${deadlineStatus}`}>
            {deadlineStatus === "danger"
              ? <><AlertTriangle size={14} /> Deadline in {daysRemaining} day{daysRemaining !== 1 ? "s" : ""} — keep pushing!</>
              : <><AlertCircle size={14} /> Deadline passed {Math.abs(daysRemaining!)} day{Math.abs(daysRemaining!) !== 1 ? "s" : ""} ago — time to catch up!</>}
          </div>
        )}

        <StartHere text={layer.startHere} />
        {/* UX-05: the layer's goals sit with the overview, before the items, instead of at the very end. */}
        <OutcomesPanel layer={layer} complete={layerDone} />
      </div>

      {(() => {
        const renderCard = (c: Course, compact = false) => (
          <ItemCard
            key={c.id}
            course={c}
            layer={layer}
            layerProgress={layerProgress}
            meta={courseMetas[c.id]}
            prereqsOf={prereqsOf}
            onPickPrereq={pickPrereq}
            onToggle={(id) => toggleKeep(layer.id, id)}
            onOpen={openCoursePanel}
            onSaveTimeline={(cid, patch) => onSaveCourseTimeline(layer.id, cid, patch)}
            compact={compact}
            inFocus={!!focusSet?.has(c.id) && !focusOnly}
            onSkill={(skill) => setFilters((f) => ({ ...f, skill }))}
          />
        )
        // Pick-one groups render as one grouped card, at the position of their first member.
        const doneIds = layerProgress?.coursesCompleted ?? []
        // "Hide done" (isHiddenWhenDone); items ticked while it is on stay until it changes, so a ticked
        // card (and the keyboard focus on it) doesn't vanish. A note says how many cards are hidden.
        const inFocus = (c: Course) => !focusSet || !focusOnly || focusSet.has(c.id)
        // "Done" for filters is the Hide-done rule (a picked group counts as done); a card ticked while
        // a filter is on stays (keptIds), so it doesn't vanish under the cursor.
        const passes = (c: Course) => matchesFilters(filters, c, isHiddenWhenDone(layer, doneIds, c) && !keptIds.has(c.id), !!courseMetas[c.id]?.hasNotes)
        const shown = (c: Course) => inFocus(c) && passes(c) && (!hideDone || keptIds.has(c.id) || !isHiddenWhenDone(layer, doneIds, c))
        // With focus-only or a filter on, a section with nothing left to show is left out.
        const narrowing = (!!focusSet && focusOnly) || filtersActive(filters)
        const hasFocus = (list: Course[]) => !narrowing || list.some((c) => inFocus(c) && passes(c))
        const matching = layer.courses.filter((c) => inFocus(c) && passes(c)).length
        const hiddenNote = (items: Course[]) => {
          const n = items.filter((c) => inFocus(c) && passes(c) && !shown(c)).length
          return n > 0 ? <p className="hidden-done-note">{n} item{n !== 1 ? "s" : ""} hidden (done)</p> : null
        }
        const renderList = (all: Course[]) => {
          const items = all.filter(shown)
          const seen = new Set<string>()
          const core = items.filter((c) => c.track !== "optional")
          const optional = items.filter((c) => c.track === "optional")
          const out: React.ReactNode[] = []
          for (const c of core) {
            if (!c.pickGroup) { out.push(renderCard(c)); continue }
            if (seen.has(c.pickGroup)) continue
            seen.add(c.pickGroup)
            const members = core.filter((m) => m.pickGroup === c.pickGroup)
            const groupSize = layer.courses.filter((m) => m.pickGroup === c.pickGroup).length
            const label = layer.pickGroups?.find((g) => g.id === c.pickGroup)?.label ?? "Pick one"
            const picked = members.some((m) => doneIds.includes(m.id))
            out.push(
              <motion.div key={`group-${c.pickGroup}`} className={`pick-group ${picked ? "is-picked" : ""}`} variants={fadeUp}>
                <div className="pick-group-head">
                  <LayersIcon size={15} />
                  <span className="pick-group-label">{label}</span>
                  <span className="pick-group-note">{picked ? "Done: one is enough" : `Finish any 1 of ${groupSize}`}</span>
                </div>
                <div className="pick-group-items">{members.map((m) => renderCard(m, true))}</div>
              </motion.div>
            )
          }
          return (
            <>
              {hiddenNote(all)}
              {out.length > 0 && <motion.div className="courses-grid" variants={staggerList(out.length)} initial="hidden" animate="show">{out}</motion.div>}
              {optional.length > 0 && (
                <details className="optional-extras" open={narrowing || undefined}>
                  <summary><ChevronDown size={14} /> Optional extras ({optional.length})</summary>
                  <motion.div className="courses-grid" variants={staggerList(optional.length)} initial="hidden" animate="show">
                    {optional.map((c) => renderCard(c))}
                  </motion.div>
                </details>
              )}
            </>
          )
        }

        const learning = layer.courses.filter((c) => c.kind !== "project")
        const projects = layer.courses.filter((c) => c.kind === "project")
        const hasStages = learning.some((c) => c.stage)
        return (
          <div id="items" className="layer-items">
            <ItemFilters courses={layer.courses} value={filters} onChange={setFilters} matching={matching} />
            {narrowing && matching === 0 && <p className="hidden-done-note">No items match. Clear a filter to see more.</p>}
            {hasStages ? (
              <>
                {STAGES.map(({ id, label }) => {
                  const items = learning.filter((c) => c.stage === id)
                  if (!items.length || !hasFocus(items)) return null
                  const h = items.filter((c) => c.track !== "optional").reduce((n, c) => n + (c.hours ?? 0), 0)
                  return (
                    <section key={id} id={`stage-${layer.id}-${id}`} className={`stage-section stage-${id}`}>
                      <div className="stage-head">
                        <StageChip tone={id}>{label}</StageChip>
                        {trackOptional?.stages.includes(id) && <StageChip>Optional in {trackOptional.label}</StageChip>}
                        {h > 0 && <span className="stage-hours">~{fmtHours(h)}</span>}
                      </div>
                      {layer.stageGoals?.[id] && <p className="stage-goal">{layer.stageGoals[id]}</p>}
                      {(() => {
                        // LM-05: the stage's checkpoint, answered in the stage project's notes.
                        const meta = layer.stages?.find((s) => s.stage === id)
                        if (!meta?.checkpoint) return null
                        const proj = meta.project ? layer.courses.find((c) => c.id === meta.project) : undefined
                        return (
                          <div className="stage-checkpoint">
                            <span className="stage-checkpoint-label"><Target size={13} aria-hidden="true" /> Checkpoint · clear it to earn {meta.rank}</span>
                            <p>{meta.checkpoint}</p>
                            {proj && (
                              <button type="button" className="stage-checkpoint-btn" onClick={() => onOpenItem(proj.id, "notes")}>
                                Answer it in the notes of &ldquo;{proj.title}&rdquo;
                              </button>
                            )}
                          </div>
                        )
                      })()}
                      {renderList(items)}
                    </section>
                  )
                })}
                {learning.some((c) => !c.stage) && hasFocus(learning.filter((c) => !c.stage)) && (
                  <section className="stage-section">
                    <div className="stage-head"><StageChip>More</StageChip></div>
                    {renderList(learning.filter((c) => !c.stage))}
                  </section>
                )}
              </>
            ) : (
              renderList(learning)
            )}
            {projects.length > 0 && hasFocus(projects) && (
              <section className="stage-section projects-section" aria-label="Projects">
                <div className="stage-head">
                  <StageChip tone="project"><Hammer size={12} aria-hidden="true" /> Projects</StageChip>
                  <span className="stage-hours">Build it, keep the evidence</span>
                </div>
                {hiddenNote(projects)}
                <motion.div className="projects-grid" variants={staggerList(projects.length)} initial="hidden" animate="show">
                  {projects.filter(shown).map((p) => (
                    <div key={p.id} className="project-wrap">
                      {p.stage && <StageChip tone={p.stage} className="project-level">{STAGES.find((s) => s.id === p.stage)?.label}</StageChip>}
                      {renderCard(p)}
                    </div>
                  ))}
                </motion.div>
              </section>
            )}
          </div>
        )
      })()}

      <AnimatePresence>
        {openCourse && (
          <CoursePanel
            key={openCourse.id}
            course={openCourse}
            layerId={layer.id}
            isCompleted={layerProgress?.coursesCompleted.includes(openCourse.id) ?? false}
            onToggle={toggleKeep}
            onClose={closeCoursePanel}
            prereqs={prereqsOf(openCourse)}
            initialTab={initialTab?.id === openCourse.id ? initialTab.tab : undefined}
            slicePos={focusIds ? slicePosition(focusIds, openCourse.id) : null}
            onStep={onOpenItem}
            onPickPrereq={pickPrereq}
            onActivity={onActivity}
            onMetaChange={refreshMetas}
            challengePassed={!!courseMetas[openCourse.id]?.challengePassed}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
