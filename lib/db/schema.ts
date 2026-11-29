import { sqliteTable, text, integer, real, uniqueIndex } from "drizzle-orm/sqlite-core"

export const progress = sqliteTable("progress", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  roadmapId: text("roadmap_id").notNull().default("ai-engineering"),
  layerId: integer("layer_id").notNull(),
  started: integer("started", { mode: "boolean" }).default(false),
  completed: integer("completed", { mode: "boolean" }).default(false),
  coursesCompleted: text("courses_completed").default("[]"),
  quizScore: real("quiz_score"),
  quizAttempts: integer("quiz_attempts").default(0),
  startedDate: text("started_date"),
  completedDate: text("completed_date"),
  deadline: text("deadline"),
  courseTimelines: text("course_timelines").default("{}"),
}, (t) => [
  uniqueIndex("progress_user_layer").on(t.userId, t.roadmapId, t.layerId),
])

export const activity = sqliteTable("activity", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  date: text("date").notNull(),
  total: integer("total").default(0),
  viewCount: integer("view_count").default(0),
  notesCount: integer("notes_count").default(0),
  codeCount: integer("code_count").default(0),
  completeCount: integer("complete_count").default(0),
}, (t) => [
  uniqueIndex("activity_user_date").on(t.userId, t.date),
])

export const courseMeta = sqliteTable("course_meta", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  courseId: text("course_id").notNull(),
  views: integer("views").default(0),
  lastEngaged: text("last_engaged"),
  hasNotes: integer("has_notes", { mode: "boolean" }).default(false),
  noteChars: integer("note_chars").default(0),
  hasCode: integer("has_code", { mode: "boolean" }).default(false),
  codeChars: integer("code_chars").default(0),
  codeRuns: integer("code_runs").default(0),
  // LM-03: set once every check of the item's Python challenge passes; a later failed run never clears it.
  challengePassed: integer("challenge_passed", { mode: "boolean" }).default(false),
}, (t) => [
  uniqueIndex("course_meta_user_course").on(t.userId, t.courseId),
])

export const notes = sqliteTable("notes", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  layerId: integer("layer_id").notNull(),
  courseId: text("course_id").notNull(),
  content: text("content").default(""),
  updatedAt: text("updated_at"),
}, (t) => [
  uniqueIndex("notes_user_layer_course").on(t.userId, t.layerId, t.courseId),
])

export const exercises = sqliteTable("exercises", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  layerId: integer("layer_id").notNull(),
  courseId: text("course_id").notNull(),
  content: text("content").default(""),
  updatedAt: text("updated_at"),
}, (t) => [
  uniqueIndex("exercises_user_layer_course").on(t.userId, t.layerId, t.courseId),
])

// LM-01/LM-02: one FSRS card state per review card (a Must-know term or a quiz question).
// card_id is "t:<layer>:<term slug>" or "q:<layer>:<question id>" (lib/reviews.ts). Dates are ISO timestamps.
export const reviews = sqliteTable("reviews", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  cardId: text("card_id").notNull(),
  due: text("due").notNull(),
  stability: real("stability").notNull().default(0),
  difficulty: real("difficulty").notNull().default(0),
  reps: integer("reps").notNull().default(0),
  lapses: integer("lapses").notNull().default(0),
  state: integer("state").notNull().default(0),
  learningSteps: integer("learning_steps").notNull().default(0),
  scheduledDays: integer("scheduled_days").notNull().default(0),
  lastReview: text("last_review"),
}, (t) => [
  uniqueIndex("reviews_user_card").on(t.userId, t.cardId),
])

// Login accounts. `id` is the user id that every other table is keyed by.
// password_hash is "scrypt:<salt hex>:<hash hex>" (lib/password.ts); set it with `npm run set-password`.
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  updatedAt: text("updated_at"),
}, (t) => [
  uniqueIndex("users_email").on(t.email),
])
