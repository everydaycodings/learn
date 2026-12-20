import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { entries, type Entry } from "@/lib/catalog"
import { EntryLink } from "@/components/home/entry-link"
import { LANG } from "@/components/home/sections"
import { duration, plural } from "@/components/subjects/format"
import { subjectStyle, topicStyle } from "@/components/subjects/identity"
import { SubjectMotif, hasMotif } from "@/components/subjects/motif"
import { LessonLayout } from "@/components/lesson/lesson-layout"
import { lessonRegistry, writtenLesson } from "@/lib/lessons"
import { loadListings } from "@/lib/lesson-code"
import { loadExercises } from "@/lib/lesson-exercises"

type Props = { params: Promise<{ subject: string; topic: string; rest: string[] }> }

const byId = (id: string) => entries.find((e) => e.id === id)
const find = ({ subject, topic, rest }: { subject: string; topic: string; rest: string[] }) => byId([subject, topic, ...rest].join("/"))

export function generateStaticParams() {
  return entries
    .filter((e) => e.kind === "subtopic" || e.kind === "lesson")
    .map((e) => {
      const [subject, topic, ...rest] = e.id.split("/")
      return { subject, topic, rest }
    })
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = find(await params)
  if (!entry) return {}
  const description = entry.summary ?? `${entry.title} in ${entry.path.join(" › ")}`
  const images = [{ url: `/og/${entry.id}`, width: 1200, height: 630, alt: entry.title }]
  return { title: entry.title, description, openGraph: { type: "article", title: entry.title, description, url: entry.href, images }, twitter: { card: "summary_large_image", title: entry.title, description, images } }
}

function Crumbs({ entry }: { entry: Entry }) {
  const ids = entry.id.split("/")
  const ancestors = ids.slice(0, -1).map((_, i) => byId(ids.slice(0, i + 1).join("/"))!)
  return (
    <nav aria-label="Breadcrumb" className="s-crumbs">
      <Link href="/#subjects">All subjects</Link>
      {ancestors.map((a) => (
        <span key={a.id}>
          {" › "}
          <Link href={a.href}>{a.title}</Link>
        </span>
      ))}
    </nav>
  )
}

export default async function LearnPage({ params }: Props) {
  const entry = find(await params)
  if (!entry) notFound()
  const children = entries.filter((e) => e.path.length === entry.path.length + 1 && e.id.startsWith(`${entry.id}/`))
  if (entry.kind === "subtopic") return <SubtopicPage entry={entry} lessons={children} />

  const def = lessonRegistry[entry.id]
  if (def && writtenLesson(entry.id)) {
    const [{ default: Lesson }, exercises, ...sets] = await Promise.all([
      def.load(),
      loadExercises(def.dir, def.meta.exercises ?? []),
      ...def.meta.code.map((base) => loadListings(def.dir, def.meta.langs, base)),
    ])
    const code = Object.fromEntries(def.meta.code.map((base, i) => [base, sets[i]]))
    return (
      <LessonLayout entry={entry} meta={def.meta} Hero={def.Hero} crumbs={<Crumbs entry={entry} />}>
        <Lesson code={code} exercises={exercises} />
      </LessonLayout>
    )
  }

  // Placeholder until this lesson is written.
  return (
    <div className="s-wrap s-page">
      <Crumbs entry={entry} />
      <h1>{entry.title}</h1>
      {entry.summary && <p className="s-page-lede">{entry.summary}</p>}
      <p className="s-page-note">
        This lesson is being written. Until it lands, search for something nearby with <kbd>/</kbd>, or go{" "}
        <Link href="/">back to the home page</Link>.
      </p>
    </div>
  )
}

function SubtopicPage({ entry, lessons }: { entry: Entry; lessons: Entry[] }) {
  const s = entry.subject
  const [, topicSlug, slug] = entry.id.split("/")
  const minutes = lessons.reduce((n, l) => n + l.lesson!.minutes, 0)
  const motif = hasMotif(slug) ? slug : hasMotif(topicSlug) ? topicSlug : s.slug

  return (
    <div className="subj sj" style={{ ...subjectStyle(s.slug), ...topicStyle(topicSlug) }}>
      <section className="sj-hero" aria-labelledby="sj-title">
        <div className="s-wrap">
          <div>
            <Crumbs entry={entry} />
            <h1 id="sj-title">{entry.title}</h1>
            {entry.summary && <p className="sj-lede">{entry.summary}</p>}
            <p className="sj-meta">
              {lessons.length === 0
                ? "Lessons for this subtopic are being written."
                : `${plural(lessons.length, "lesson")}, about ${duration(minutes)} of reading.`}
            </p>
          </div>
          <div className="sj-art">
            <SubjectMotif slug={motif} live />
          </div>
        </div>
      </section>

      <section className="s-sec sj-grid-sec" aria-labelledby="sj-lessons">
        <div className="s-wrap">
          <div className="s-sec-head">
            <h2 id="sj-lessons">Lessons</h2>
            <p>Each one: intuition, a demo, the real terms, then code.</p>
          </div>
          {lessons.length === 0 ? (
            <p className="sj-empty">
              Lessons for this subtopic are being written. Search for something nearby with <kbd>/</kbd>.
            </p>
          ) : (
            <ol className="s-grid">
              {lessons.map((e) => {
                const lessonSlug = e.id.split("/").at(-1)!
                return (
                  <li key={e.id} className="subj">
                    <EntryLink entry={e} className="s-card">
                      <span className="s-card-art"><SubjectMotif slug={hasMotif(lessonSlug) ? lessonSlug : motif} /></span>
                      <span className="s-card-body">
                        <span className="s-card-title">{e.title}</span>
                        {e.summary && <span className="s-card-blurb">{e.summary}</span>}
                        <span className="s-card-topics">{e.lesson!.langs.map((l) => LANG[l] ?? l).join(", ")}</span>
                        <span className="s-card-count num">{writtenLesson(e.id) ? `${e.lesson!.minutes} min` : "Coming soon"}</span>
                      </span>
                    </EntryLink>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </section>
    </div>
  )
}
