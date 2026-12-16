import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { entries, type Entry } from "@/lib/catalog"
import { EntryLink } from "@/components/home/entry-link"
import { LANG } from "@/components/home/sections"
import { duration, plural } from "@/components/subjects/format"
import { subjectStyle, topicStyle } from "@/components/subjects/identity"
import { SubjectMotif, hasMotif } from "@/components/subjects/motif"
import { SUBTOPIC_ICONS } from "@/components/subjects/subtopic-icons"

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
  return entry ? { title: entry.title, description: entry.summary ?? `${entry.title} in ${entry.path.join(" › ")}` } : {}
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

  // Placeholder until real lesson pages exist.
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
  const Icon = SUBTOPIC_ICONS[slug]
  const minutes = lessons.reduce((n, l) => n + l.lesson!.minutes, 0)

  return (
    <div className="subj sj" style={{ ...subjectStyle(s.slug), ...topicStyle(topicSlug) }}>
      <section className="sj-hero" aria-labelledby="sj-title">
        <div className="s-wrap">
          <div>
            <Crumbs entry={entry} />
            <h1 id="sj-title">{entry.title}</h1>
            <p className="sj-meta">
              {lessons.length === 0
                ? "Lessons for this subtopic are being written."
                : `${plural(lessons.length, "lesson")}, about ${duration(minutes)} of reading.`}
            </p>
          </div>
          <div className="sj-art sj-art-sm">
            {Icon ? (
              <span className="s-card-icon">
                <Icon weight="duotone" aria-hidden />
              </span>
            ) : (
              <SubjectMotif slug={hasMotif(topicSlug) ? topicSlug : s.slug} live />
            )}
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
            <ol className="s-latest s-lessons">
              {lessons.map((e, i) => (
                <li key={e.id}>
                  <EntryLink entry={e}>
                    <span className="s-l-date num" aria-hidden>{i + 1}</span>
                    <span>
                      <span className="s-l-title">{e.title}</span>
                      {e.summary && <span className="s-l-path">{e.summary}</span>}
                    </span>
                    <span className="s-l-meta">
                      <span className="num">{e.lesson!.minutes} min</span>
                      <span className="s-langs">
                        {e.lesson!.langs.map((l) => <span key={l}>{LANG[l] ?? l}</span>)}
                      </span>
                    </span>
                  </EntryLink>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  )
}
