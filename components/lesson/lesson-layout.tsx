import type { ComponentType } from "react"
import Link from "next/link"
import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react/dist/ssr"
import { entries, type Entry } from "@/lib/catalog"
import { reviewId, type GlossaryEntry, type LangId, type LevelMeta, type Reference } from "@/lib/lesson-types"
import { subjectStyle, topicStyle } from "@/components/subjects/identity"
import { EntryLink } from "@/components/home/entry-link"
import { Progress } from "./progress"
import { Toc } from "./toc"
import { GlossaryProvider } from "./term"
import { LevelsProvider } from "./level"
import { CompleteToggle } from "./lesson-footer"
import "./ui.css"
import "./lesson.css"

const LANG_NAME: Record<LangId, string> = { python: "Python", c: "C", rust: "Rust", go: "Go", ts: "TypeScript" }

type Meta = { langs: LangId[]; levels?: LevelMeta[]; glossary: Record<string, GlossaryEntry>; references: Reference[] }

export function LessonLayout({ entry, meta, Hero, crumbs, children }: { entry: Entry; meta: Meta; Hero: ComponentType; crumbs: React.ReactNode; children: React.ReactNode }) {
  const [, topicSlug] = entry.id.split("/")
  const parent = entry.id.slice(0, entry.id.lastIndexOf("/"))
  const siblings = entries.filter((e) => e.kind === "lesson" && e.id.startsWith(`${parent}/`) && e.path.length === entry.path.length)
  const at = siblings.findIndex((e) => e.id === entry.id)
  const prev: Entry | undefined = siblings[at - 1]
  const next: Entry | undefined = siblings[at + 1]

  return (
    <div className="subj sj lesson" style={{ ...subjectStyle(entry.subject.slug), ...topicStyle(topicSlug) }}>
      <Progress />
      <header className="sj-hero">
        <div className="s-wrap">
          <div>
            {crumbs}
            <h1>{entry.title}</h1>
            {entry.summary && <p className="sj-lede">{entry.summary}</p>}
            <p className="sj-meta">
              <span className="num">{entry.lesson!.minutes} min</span>{meta.langs.length > 0 && ` · ${meta.langs.map((l) => LANG_NAME[l]).join(", ")}`}
            </p>
          </div>
          <div className="sj-art">
            <Hero />
          </div>
        </div>
      </header>

      <div className="s-wrap l-body">
        <aside className="l-rail">
          <Toc />
        </aside>
        <GlossaryProvider glossary={meta.glossary}>
          <LevelsProvider lessonId={entry.id} levels={(meta.levels ?? []).map((l) => ({ id: l.id, title: l.title, promise: l.promise, minutes: l.minutes, learned: l.learned, reviewIds: l.review.map((q) => reviewId(entry.id, l.id, q.id)) }))}>
            <article className="l-prose">{children}</article>
          </LevelsProvider>
        </GlossaryProvider>
      </div>

      <footer className="s-wrap l-foot">
        <div className="l-foot-inner">
          <CompleteToggle id={entry.id} />
          {meta.references.length > 0 && (
            <section aria-labelledby="l-refs">
              <h2 id="l-refs">References</h2>
              <ul>
                {meta.references.map((r) => (
                  <li key={r.href}>
                    <a href={r.href} target="_blank" rel="noreferrer noopener">{r.title}</a>
                    {r.note && <span>{r.note}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <nav className="l-pn" aria-label="More lessons in this subtopic">
            {prev ? (
              <EntryLink entry={prev} className="u-panel l-pn-prev">
                <ArrowLeftIcon size={18} aria-hidden />
                <span><small>Previous</small>{prev.title}</span>
              </EntryLink>
            ) : <span />}
            {next ? (
              <EntryLink entry={next} className="u-panel l-pn-next">
                <span><small>Next</small>{next.title}</span>
                <ArrowRightIcon size={18} aria-hidden />
              </EntryLink>
            ) : (
              <Link href={`/learn/${parent}`} className="u-panel l-pn-next">
                <span><small>Done here</small>Back to the subtopic</span>
                <ArrowRightIcon size={18} aria-hidden />
              </Link>
            )}
          </nav>
        </div>
      </footer>
    </div>
  )
}
