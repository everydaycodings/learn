import { AtomIcon, CaretDownIcon, CpuIcon, FilmStripIcon, GlobeIcon, LockKeyIcon, MathOperationsIcon } from "@phosphor-icons/react/dist/ssr"
import { entries, latestLessons, subjects } from "@/lib/catalog"
import { EntryLink } from "./lesson-link"

const ICONS = { LockKey: LockKeyIcon, FilmStrip: FilmStripIcon, Globe: GlobeIcon, Cpu: CpuIcon, MathOperations: MathOperationsIcon, Atom: AtomIcon }
const byId = new Map(entries.map((e) => [e.id, e]))
const LANG: Record<string, string> = { python: "Python", ts: "TS", go: "Go", rust: "Rust", c: "C", cpp: "C++", java: "Java" }
const date = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" })

export function SubjectIndex() {
  return (
    <section className="v6-sec" aria-labelledby="v6-subjects">
      <div className="v6-wrap">
        <div className="v6-sec-head">
          <h2 id="v6-subjects">Browse by subject</h2>
          <p>Open one to see its topics and lessons.</p>
        </div>
        <div className="v6-subjects">
          {subjects.map((s, i) => {
            const Icon = ICONS[s.icon as keyof typeof ICONS] ?? AtomIcon
            const count = s.topics.reduce((n, t) => n + t.subtopics.reduce((m, st) => m + st.lessons.length, 0), 0)
            return (
              <details key={s.slug} className="v6-subj" open={i === 0}>
                <summary>
                  <span className="v6-subj-icon"><Icon size={22} aria-hidden /></span>
                  <span>
                    <span className="v6-subj-title">{s.title}</span>
                    <span className="v6-subj-blurb">{s.blurb}</span>
                  </span>
                  <span className="v6-subj-count num">{count} {count === 1 ? "lesson" : "lessons"}</span>
                  <CaretDownIcon size={18} className="v6-caret" aria-hidden />
                </summary>
                <div className="v6-subj-body">
                  {s.topics.map((t) => (
                    <div key={t.slug} className="v6-topic">
                      <h3><EntryLink entry={byId.get(`${s.slug}/${t.slug}`)!}>{t.title}</EntryLink></h3>
                      <p>{t.blurb}</p>
                      {t.subtopics.map((st) => (
                        <div key={st.slug} className="v6-sub">
                          <EntryLink entry={byId.get(`${s.slug}/${t.slug}/${st.slug}`)!} className="v6-sub-title">{st.title}</EntryLink>
                          <ul>
                            {st.lessons.map((l) => (
                              <li key={l.slug}>
                                <EntryLink entry={byId.get(`${s.slug}/${t.slug}/${st.slug}/${l.slug}`)!}>
                                  <span>{l.title}</span>
                                  <span className="num">{l.minutes} min</span>
                                </EntryLink>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </details>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function LatestLessons() {
  return (
    <section className="v6-sec" aria-labelledby="v6-latest">
      <div className="v6-wrap">
        <div className="v6-sec-head">
          <h2 id="v6-latest">New lessons</h2>
          <p>Each one: intuition, a demo, the real terms, then code.</p>
        </div>
        <ol className="v6-latest">
          {latestLessons.slice(0, 6).map((e) => (
            <li key={e.id}>
              <EntryLink entry={e}>
                <span className="v6-l-date num">{date.format(new Date(e.lesson!.added))}</span>
                <span>
                  <span className="v6-l-title">{e.title}</span>
                  <span className="v6-l-path">{e.path.join(" › ")}</span>
                </span>
                <span className="v6-l-meta">
                  <span className="num">{e.lesson!.minutes} min</span>
                  <span className="v6-langs">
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
