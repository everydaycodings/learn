import { latestLessons, subjects, type Subject, type Topic } from "@/lib/catalog"
import { subjectStyle } from "@/components/subjects/identity"
import { CatalogCard } from "@/components/subjects/catalog-card"
import { EntryLink } from "./entry-link"

export const LANG: Record<string, string> = { python: "Python", ts: "TS", go: "Go", rust: "Rust", c: "C", cpp: "C++", java: "Java" }
const date = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" })

export const topicLessonCount = (t: Topic) => t.subtopics.reduce((n, st) => n + st.lessons.length, 0)
export const lessonCount = (s: Subject) => s.topics.reduce((n, t) => n + topicLessonCount(t), 0)

export function SubjectGrid() {
  return (
    <section className="s-sec" id="subjects" aria-labelledby="home-subjects">
      <div className="s-wrap">
        <div className="s-sec-head">
          <h2 id="home-subjects">Browse by subject</h2>
          <p>Pick a subject to see its topics.</p>
        </div>
        <ul className="s-grid">
          {subjects.map((s) => (
            <CatalogCard
              key={s.slug}
              href={`/learn/${s.slug}`}
              slug={s.slug}
              title={s.title}
              blurb={s.blurb}
              contents={s.topics.map((t) => t.title)}
              lessons={lessonCount(s)}
              style={subjectStyle(s.slug)}
            />
          ))}
        </ul>
      </div>
    </section>
  )
}

export function LatestLessons() {
  if (!latestLessons.length) return null
  return (
    <section className="s-sec" aria-labelledby="home-latest">
      <div className="s-wrap">
        <div className="s-sec-head">
          <h2 id="home-latest">New lessons</h2>
          <p>Each one: intuition, a demo, the real terms, then code.</p>
        </div>
        <ol className="s-latest">
          {latestLessons.slice(0, 6).map((e) => (
            <li key={e.id} className="subj" style={subjectStyle(e.subject.slug)}>
              <EntryLink entry={e}>
                <span className="s-l-date num">{date.format(new Date(e.lesson!.added))}</span>
                <span>
                  <span className="s-l-title">{e.title}</span>
                  <span className="s-l-path">{e.path.join(" › ")}</span>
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
      </div>
    </section>
  )
}
