"use client"

import * as React from "react"
import type { Icon } from "@phosphor-icons/react"
import { AtomIcon, CaretDownIcon, CpuIcon, FilmStripIcon, GlobeIcon, LockKeyIcon, MathOperationsIcon } from "@phosphor-icons/react"
import { entries, subjects } from "@/lib/catalog"
import { GoLink } from "./go-link"

const ICONS: Record<string, Icon> = {
  LockKey: LockKeyIcon,
  FilmStrip: FilmStripIcon,
  Globe: GlobeIcon,
  Cpu: CpuIcon,
  MathOperations: MathOperationsIcon,
  Atom: AtomIcon,
}
const byId = new Map(entries.map((e) => [e.id, e]))

export function SubjectBrowser() {
  const [open, setOpen] = React.useState<string | null>(subjects[0]?.slug ?? null)
  const id = React.useId()
  return (
    <section aria-labelledby={`${id}-h`} className="nb-sec">
      <h2 id={`${id}-h`}>Subjects</h2>
      <p className="nb-lede">Open a subject to see its topics, subtopics and lessons. Every line is a link.</p>
      <ul className="nb-subjects">
        {subjects.map((s) => {
          const Ic = ICONS[s.icon] ?? AtomIcon
          const isOpen = open === s.slug
          return (
            <li key={s.slug}>
              <h3>
                <button
                  type="button"
                  className="nb-subj"
                  aria-expanded={isOpen}
                  aria-controls={`${id}-${s.slug}`}
                  onClick={() => setOpen(isOpen ? null : s.slug)}
                >
                  <span className="nb-sym">{s.symbol}</span>
                  <span className="nb-subj-title"><Ic aria-hidden weight="regular" />{s.title}</span>
                  <span className="nb-subj-blurb">{s.blurb}</span>
                  <CaretDownIcon aria-hidden className="nb-caret" />
                </button>
              </h3>
              {isOpen && (
                <div id={`${id}-${s.slug}`} className="nb-panel">
                  {s.topics.map((t) => (
                    <div key={t.slug}>
                      <GoLink e={byId.get(`${s.slug}/${t.slug}`)!} className="nb-topic">{t.title}</GoLink>
                      <p className="nb-topic-blurb">{t.blurb}</p>
                      {t.subtopics.map((st) => (
                        <div key={st.slug} className="nb-sub">
                          <GoLink e={byId.get(`${s.slug}/${t.slug}/${st.slug}`)!} className="nb-subtitle">{st.title}</GoLink>
                          <ul>
                            {st.lessons.map((l) => (
                              <li key={l.slug}>
                                <GoLink e={byId.get(`${s.slug}/${t.slug}/${st.slug}/${l.slug}`)!} className="nb-lesson">
                                  <span>{l.title}</span>
                                  <span className="nb-min">{l.minutes} min</span>
                                </GoLink>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
