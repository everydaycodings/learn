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

export type LessonMeta = {
  langs: LangId[]
  code: string[] // listing sets: "aes" loads code/aes.{py,c,rs,go,ts}
  glossary: Record<string, GlossaryEntry>
  references: Reference[]
}
// What every lesson.mdx receives: props.code.<set>
export type LessonProps = { code: Record<string, CodeListing[]> }
export type LessonDef = {
  dir: string
  meta: LessonMeta
  Hero: ComponentType // the looping demo beside the title
  load: () => Promise<{ default: ComponentType<LessonProps> }>
}
