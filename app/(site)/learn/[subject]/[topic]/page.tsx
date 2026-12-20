import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { entries, subjects } from "@/lib/catalog"
import { topicLessonCount } from "@/components/home/sections"
import { CatalogCard } from "@/components/subjects/catalog-card"
import { LearningPath } from "@/components/subjects/learning-path"
import { duration, plural } from "@/components/subjects/format"
import { subjectStyle, topicStyle } from "@/components/subjects/identity"
import { SubjectMotif, hasMotif } from "@/components/subjects/motif"

type Props = { params: Promise<{ subject: string; topic: string }> }

function find(subject: string, topic: string) {
  const s = subjects.find((x) => x.slug === subject)
  const t = s?.topics.find((x) => x.slug === topic)
  return s && t ? { s, t } : null
}

export function generateStaticParams() {
  return subjects.flatMap((s) => s.topics.map((t) => ({ subject: s.slug, topic: t.slug })))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject, topic } = await params
  const hit = find(subject, topic)
  return hit ? { title: `${hit.t.title} in ${hit.s.title}`, description: hit.t.blurb } : {}
}

export default async function TopicPage({ params }: Props) {
  const { subject, topic } = await params
  const hit = find(subject, topic)
  if (!hit) notFound()
  const { s, t } = hit
  const count = topicLessonCount(t)
  const base = `/learn/${s.slug}/${t.slug}`
  const lessons = entries.filter((e) => e.kind === "lesson" && e.id.startsWith(`${s.slug}/${t.slug}/`))
  const minutes = t.subtopics.flatMap((st) => st.lessons).reduce((n, l) => n + l.minutes, 0)

  return (
    <div className="subj sj" style={{ ...subjectStyle(s.slug), ...topicStyle(t.slug) }}>
      <section className="sj-hero" aria-labelledby="sj-title">
        <div className="s-wrap">
          <div>
            <nav aria-label="Breadcrumb" className="s-crumbs">
              <Link href="/#subjects">All subjects</Link> › <Link href={`/learn/${s.slug}`}>{s.title}</Link>
            </nav>
            <h1 id="sj-title">{t.title}</h1>
            <p className="sj-lede">{t.blurb}</p>
            <p className="sj-meta">
              {count === 0
                ? "Lessons for this topic are being written."
                : `${plural(t.subtopics.length, "subtopic")} and ${plural(count, "lesson")}, about ${duration(minutes)} of reading.`}
            </p>
          </div>
          <div className="sj-art">
            <SubjectMotif slug={hasMotif(t.slug) ? t.slug : s.slug} live />
          </div>
        </div>
      </section>

      <section className="s-sec sj-grid-sec" aria-labelledby="sj-subtopics">
        <div className="s-wrap">
          <div className="s-sec-head">
            <h2 id="sj-subtopics">Browse by subtopic</h2>
            <p>Pick a subtopic to see its lessons.</p>
          </div>
          {t.subtopics.length === 0 ? (
            <p className="sj-empty">Subtopics for this topic are being written.</p>
          ) : (
            <ul className="s-grid">
              {t.subtopics.map((st) => (
                <CatalogCard
                  key={st.slug}
                  href={`${base}/${st.slug}`}
                  slug={hasMotif(st.slug) ? st.slug : hasMotif(t.slug) ? t.slug : s.slug}
                  title={st.title}
                  contents={st.lessons.map((l) => l.title)}
                  lessons={st.lessons.length}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      {count > 0 && (
        <section className="s-sec" aria-labelledby="sj-path">
          <div className="s-wrap">
            <div className="s-sec-head">
              <h2 id="sj-path">Learning path</h2>
              <p>Read them in this order, or jump to what you need.</p>
            </div>
            <LearningPath topic={t} base={base} lessons={lessons} />
          </div>
        </section>
      )}
    </div>
  )
}
