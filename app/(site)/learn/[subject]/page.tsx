import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { subjects } from "@/lib/catalog"
import { lessonCount, topicLessonCount } from "@/components/home/sections"
import { CatalogCard } from "@/components/subjects/catalog-card"
import { duration, plural } from "@/components/subjects/format"
import { subjectStyle, topicStyle } from "@/components/subjects/identity"
import { SubjectMotif, hasMotif } from "@/components/subjects/motif"

type Props = { params: Promise<{ subject: string }> }

export function generateStaticParams() {
  return subjects.map((s) => ({ subject: s.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject } = await params
  const s = subjects.find((x) => x.slug === subject)
  return s ? { title: s.title, description: s.blurb } : {}
}

export default async function SubjectPage({ params }: Props) {
  const { subject } = await params
  const s = subjects.find((x) => x.slug === subject)
  if (!s) notFound()
  const count = lessonCount(s)
  const minutes = s.topics.flatMap((t) => t.subtopics.flatMap((st) => st.lessons)).reduce((n, l) => n + l.minutes, 0)

  return (
    <div className="subj sj" style={subjectStyle(s.slug)}>
      <section className="sj-hero" aria-labelledby="sj-title">
        <div className="s-wrap">
          <div>
            <nav aria-label="Breadcrumb" className="s-crumbs">
              <Link href="/#subjects">All subjects</Link>
            </nav>
            <h1 id="sj-title">{s.title}</h1>
            <p className="sj-lede">{s.blurb}</p>
            <p className="sj-meta">
              {count === 0
                ? "Lessons for this subject are being written."
                : `${plural(s.topics.length, "topic")} and ${plural(count, "lesson")}, about ${duration(minutes)} of reading.`}
            </p>
          </div>
          <div className="sj-art">
            <SubjectMotif slug={s.slug} live />
          </div>
        </div>
      </section>

      <section className="s-sec sj-grid-sec" aria-labelledby="sj-topics">
        <div className="s-wrap">
          <div className="s-sec-head">
            <h2 id="sj-topics">Topics</h2>
            <p>Pick a topic to see its lessons.</p>
          </div>
          {s.topics.length === 0 ? (
            <p className="sj-empty">Topics for this subject are being written.</p>
          ) : (
            <ul className="s-grid">
              {s.topics.map((t) => (
                <CatalogCard
                  key={t.slug}
                  href={`/learn/${s.slug}/${t.slug}`}
                  slug={hasMotif(t.slug) ? t.slug : s.slug}
                  title={t.title}
                  blurb={t.blurb}
                  contents={t.subtopics.map((st) => st.title)}
                  lessons={topicLessonCount(t)}
                  style={topicStyle(t.slug)}
                />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
