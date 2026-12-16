"use client"

import { useId, useRef, useState, type KeyboardEvent } from "react"
import Link from "next/link"
import { AtomIcon, CpuIcon, FilmStripIcon, GlobeIcon, LockKeyIcon, MathOperationsIcon, type Icon } from "@phosphor-icons/react"
import { subjects, type Subject } from "@/lib/catalog"
import { recordVisit } from "@/hooks/use-continue-learning"

const ICONS: Record<string, Icon> = {
  LockKey: LockKeyIcon,
  FilmStrip: FilmStripIcon,
  Globe: GlobeIcon,
  Cpu: CpuIcon,
  MathOperations: MathOperationsIcon,
  Atom: AtomIcon,
}
const iconOf = (s: Subject) => ICONS[s.icon] ?? AtomIcon

const lessonCount = (s: Subject) => s.topics.reduce((n, t) => n + t.subtopics.reduce((m, st) => m + st.lessons.length, 0), 0)

export function Chapters() {
  const id = useId()
  const [sel, setSel] = useState(0)
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const onKey = (e: KeyboardEvent) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0
    const to = e.key === "Home" ? 0 : e.key === "End" ? subjects.length - 1 : d ? (sel + d + subjects.length) % subjects.length : -1
    if (to < 0) return
    e.preventDefault()
    setSel(to)
    refs.current[to]?.focus()
  }

  const s = subjects[sel]
  return (
    <div className="grid gap-6 lg:grid-cols-[14rem_1fr] lg:gap-0">
      <div role="tablist" aria-label="Subjects" aria-orientation="vertical" onKeyDown={onKey} className="flex flex-wrap gap-2 lg:flex-col lg:gap-1.5 lg:pt-3">
        {subjects.map((x, i) => {
          const I = iconOf(x)
          return (
            <button
              key={x.slug}
              ref={(el) => { refs.current[i] = el }}
              role="tab"
              id={`${id}-tab-${i}`}
              aria-selected={sel === i}
              aria-controls={`${id}-panel`}
              tabIndex={sel === i ? 0 : -1}
              onClick={() => setSel(i)}
              className={`fg-tab flex min-h-11 items-center gap-2.5 rounded-t-md px-3.5 py-2 text-left font-bold lg:rounded-l-none lg:rounded-r-xl lg:py-2.5 lg:pr-4 ${sel === i ? "lg:-mr-px lg:pl-5" : "lg:mr-4"}`}
              style={{ transition: "margin 160ms ease-out, padding 160ms ease-out" }}
            >
              <I size={20} aria-hidden />
              <span>{x.title}</span>
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${sel}`} tabIndex={0} className="fg-deep border fg-hair p-6 sm:p-9">
        <h3 className="fg-display text-4xl sm:text-5xl">{s.title}</h3>
        <p className="fg-dim mt-1 flex flex-wrap items-baseline gap-x-3">
          <span>{s.blurb}</span>
          <Link href={`/learn/${s.slug}`} className="fg-entry fg-brass font-bold">
            Open the chapter ›
          </Link>
        </p>
        <div className="mt-8 space-y-9">
          {s.topics.map((t) => (
            <section key={t.slug} aria-labelledby={`${id}-${s.slug}-${t.slug}`}>
              <h4 id={`${id}-${s.slug}-${t.slug}`} className="fg-display text-2xl sm:text-3xl">
                <Link href={`/learn/${s.slug}/${t.slug}`} className="fg-entry">{t.title}</Link>
              </h4>
              <p className="fg-dim">{t.blurb}</p>
              <div className="mt-3 space-y-4 pl-4 sm:pl-8">
                {t.subtopics.map((st) => (
                  <div key={st.slug}>
                    <h5 className="font-bold">
                      <Link href={`/learn/${s.slug}/${t.slug}/${st.slug}`} className="fg-entry">{st.title}</Link>
                    </h5>
                    <ul className="mt-1 pl-4 sm:pl-6">
                      {st.lessons.map((l) => (
                        <li key={l.slug}>
                          <Link
                            href={`/learn/${s.slug}/${t.slug}/${st.slug}/${l.slug}`}
                            onClick={() => recordVisit(`${s.slug}/${t.slug}/${st.slug}/${l.slug}`)}
                            className="fg-entry flex gap-2 py-1"
                          >
                            <span>{l.title}</span>
                            <span className="fg-dots" aria-hidden />
                            <span className="fg-num fg-brass shrink-0">{l.minutes} min</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Plate 2: branching figure drawn from the catalog, then the leader-dotted contents. */
export function Contents() {
  const rowH = 58
  const h = subjects.length * rowH + 16
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <figure className="fg-deep border fg-hair p-5 lg:self-start">
        <svg viewBox={`0 0 440 ${h}`} aria-hidden className="w-full" fill="none" stroke="var(--fg-brass)" strokeWidth="1.5">
          <path d={`M14 ${rowH / 2 + 8} V${(subjects.length - 1) * rowH + rowH / 2 + 8}`} />
          {subjects.map((s, i) => {
            const y = i * rowH + rowH / 2 + 8
            return (
              <g key={s.slug}>
                <path d={`M14 ${y} H44`} />
                <circle cx="52" cy={y} r="8" fill="var(--fg-brass)" stroke="none" />
                <text x="72" y={y} dominantBaseline="central" fill="var(--fg-ink)" stroke="none" fontSize="18" style={{ fontFamily: "var(--font-fg-display)" }}>
                  {s.symbol}
                </text>
                <path d={`M60 ${y} H${112 + (s.topics.length - 1) * 80}`} stroke="var(--fg-rule)" />
                {s.topics.map((t, j) => {
                  const x = 112 + j * 80
                  const n = t.subtopics.flatMap((st) => st.lessons)
                  return (
                    <g key={t.slug}>
                      <circle cx={x} cy={y} r="5" fill="var(--fg-cloth)" />
                      {n.map((_, k) => (
                        <circle key={k} cx={x - 1 + (k % 6) * 9} cy={y + 14 + Math.floor(k / 6) * 8} r="2.5" fill="var(--fg-ink)" stroke="none" />
                      ))}
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
        <figcaption className="fg-dim mt-3 border-t fg-hair pt-3 text-sm">
          <b className="fg-brass">Plate 2:</b> the guide as a tree. Trunk to subject, subject to topics (rings), topics to lessons (dots).
        </figcaption>
      </figure>

      <nav aria-label="Contents" className="min-w-0">
        <ul className="space-y-6 sm:columns-2 sm:gap-10 sm:space-y-0 [&>li]:break-inside-avoid sm:[&>li]:mb-7">
          {subjects.map((s) => (
            <li key={s.slug}>
              <Link href={`/learn/${s.slug}`} className="fg-entry fg-display flex gap-2 text-2xl">
                <span>{s.title}</span>
                <span className="fg-dots" aria-hidden />
                <span className="fg-num fg-dim shrink-0 font-sans text-base">{lessonCount(s)}</span>
              </Link>
              <ul className="mt-1">
                {s.topics.map((t) => (
                  <li key={t.slug}>
                    <Link href={`/learn/${s.slug}/${t.slug}`} className="fg-entry flex gap-2 py-0.5 pl-4 font-bold">
                      <span>{t.title}</span>
                      <span className="fg-dots" aria-hidden />
                    </Link>
                    <ul>
                      {t.subtopics.map((st) => (
                        <li key={st.slug}>
                          <Link href={`/learn/${s.slug}/${t.slug}/${st.slug}`} className="fg-entry fg-dim flex gap-2 py-0.5 pl-9 text-base">
                            <span>{st.title}</span>
                            <span className="fg-dots" aria-hidden />
                            <span className="fg-num shrink-0">{st.lessons.length}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
