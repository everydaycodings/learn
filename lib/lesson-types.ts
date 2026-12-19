// Shared contracts for lesson pages. Code listings are loaded at build time (lib/lesson-code.ts)
// and handed to client components as plain data.
import type { ComponentType } from "react"

export type LangId = "python" | "c" | "rust" | "go" | "ts"

export type CodeListing = {
  lang: LangId
  filename: string // e.g. "aes.py"
  source: string // clean source, markers stripped (what Copy/Download give)
  lines: string[] // Shiki-highlighted HTML per line (dual theme via CSS vars), same count as source lines
  regions: Record<string, [number, number]> // 1-based inclusive line ranges from @step markers, keyed by step name
  notes: Record<number, string> // 1-based line → plain-text explanation, from @note comments
  playground?: string // URL to run it online, if any
  verified: boolean // true when `npm test` ran this listing and its output matched
}

export type GlossaryEntry = { term: string; definition: string }
export type Reference = { title: string; href: string; note?: string }

/** One question that comes back 1, 3 and 7 days after its level is finished. */
export type ReviewQuestion = { id: string; question: string; options: string[]; answer: number; why: string }

/** One rung of a lesson. `<Level id>` in lesson.mdx wraps the content; everything else about it lives here. */
export type LevelMeta = {
  id: string // "idea"; the heading's anchor is "level-idea"
  title: string
  promise: string // one line, shown while collapsed: what the reader can do afterwards
  minutes: number
  learned: string[] // shown at the stopping point: what the reader now knows
  review: ReviewQuestion[]
}

/** Id of a review question across the whole site, as stored in the browser. */
export const reviewId = (lessonId: string, levelId: string, questionId: string) => `${lessonId}#${levelId}/${questionId}`

// Languages that run in the page. The same tests.json checks both.
export type RunLang = "ts" | "python"
export type Json = string | number | boolean | null | Json[] | { [k: string]: Json }

/** exercises/<name>/tests.json */
export type ExerciseSpec = {
  title: string
  entry: Record<RunLang, string> // function the tests call: { ts: "subBytes", python: "sub_bytes" }
  hints: string[] // small to large
  tests: { name: string; args: Json[]; expected: Json }[]
  mistakes: { test: number; output: Json; why: string }[] // known wrong output of tests[test], and its reason
}
/** Spec plus the files beside it: starter, solution and an optional prelude (code supplied to the reader) per language. */
export type ExerciseData = ExerciseSpec & { name: string; files: Record<RunLang, { starter: string; solution: string; prelude: string }> }

export type LessonMeta = {
  langs: LangId[] // may be empty: not every subject has code
  code: string[] // listing sets: "aes" loads code/aes.{py,c,rs,go,ts}
  exercises?: string[] // folders under exercises/, in order
  levels?: LevelMeta[] // in order; a lesson without levels is one open page
  glossary: Record<string, GlossaryEntry>
  references: Reference[]
}
// What every lesson.mdx receives: props.code.<set>, props.exercises["<name>"]
export type LessonProps = { code: Record<string, CodeListing[]>; exercises: Record<string, ExerciseData> }
export type LessonDef = {
  dir: string
  meta: LessonMeta
  Hero: ComponentType // the looping demo beside the title
  load: () => Promise<{ default: ComponentType<LessonProps> }>
}
