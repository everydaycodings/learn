"use client"

import { useState } from "react"
import { AtomIcon, CaretDownIcon, CpuIcon, FilmStripIcon, GlobeIcon, LockKeyIcon, MathOperationsIcon } from "@phosphor-icons/react"
import { useGoTo } from "@/components/search-command"
import { subjects, entries, type Subject } from "@/lib/catalog"
import { GoLink } from "./go-link"

const ICONS: Record<string, typeof AtomIcon> = { LockKey: LockKeyIcon, FilmStrip: FilmStripIcon, Globe: GlobeIcon, Cpu: CpuIcon, MathOperations: MathOperationsIcon, Atom: AtomIcon }
const byId = new Map(entries.map((e) => [e.id, e]))
const lessonEntry = (s: Subject, t: string, st: string, l: string) => byId.get(`${s.slug}/${t}/${st}/${l}`)!

/** Lessons numbered 1..n within a subject, in catalog order. */
function numbered(s: Subject) {
  let n = 0
  return s.topics.map((t) => ({
    ...t,
    subtopics: t.subtopics.map((st) => ({ ...st, lessons: st.lessons.map((l) => ({ ...l, n: ++n, entry: lessonEntry(s, t.slug, st.slug, l.slug) })) })),
  }))
}

const PART_W = 140, PART_H = 46, STEP = 76

function Assembly({ s, on, onSelect }: { s: Subject; on: boolean; onSelect: () => void }) {
  const goTo = useGoTo()
  const Icon = ICONS[s.icon] ?? AtomIcon
  const topics = numbered(s)
  const h = Math.max(210, 36 + topics.length * STEP + 24)
  return (
    <svg viewBox={`0 0 440 ${h}`} role="group" aria-label={`${s.title}: ${topics.length} topics exploded from the assembly`}>
      {/* explosion axis */}
      <line x1="132" y1="92" x2={160 + topics.length * 8} y2={30 + topics.length * STEP} stroke="var(--line)" strokeDasharray="3 5" />
      <g role="button" tabIndex={0} aria-pressed={on} aria-label={`${s.title}, ${on ? "selected" : "select to expand"}`}
        onClick={onSelect} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect() } }}>
        <path d="M28 28H140V140M20 36L28 28M132 36L140 28M132 148L140 140" fill="none" stroke="var(--ink)" strokeWidth="1.25" />
        <rect x="20" y="36" width="112" height="112" rx="4" fill={on ? "var(--data-soft)" : "var(--panel)"} stroke="var(--ink)" strokeWidth="1.5" />
        <g transform="translate(58 52)" style={{ color: "var(--data)" }}><Icon size={36} color="currentColor" aria-hidden /></g>
        <text x="76" y="118" textAnchor="middle" fontSize="22" fontWeight="650">{s.symbol}</text>
        <text x="20" y="176" fontSize="17" fontWeight="650">{cutT(s.title, 15)}</text>
        <text x="20" y="196" fontSize="13" className="m">{topics.length} topics</text>
      </g>
      <g className="parts">
        {topics.map((t, i) => {
          const x = 160 + i * 8, y = 24 + i * STEP, ls = t.subtopics.flatMap((st) => st.lessons)
          return (
            <g key={t.slug}>
              <path d={`M132 92 L${x} ${y + PART_H / 2}`} stroke="var(--line)" strokeDasharray="3 5" fill="none" />
              <rect x={x} y={y} width={PART_W} height={PART_H} rx="3" fill="var(--panel)" stroke="var(--ink)" strokeWidth="1.25" />
              <text x={x + 10} y={y + 20} fontSize="14" fontWeight="600">{cutT(t.title, 17)}</text>
              <text x={x + 10} y={y + 37} fontSize="12" className="m num">{ls.length} {ls.length === 1 ? "lesson" : "lessons"}</text>
              {ls.map((l, j) => {
                const cx = x + PART_W + 26 + (j % 4) * 24, cy = y + 14 + Math.floor(j / 4) * 24
                return (
                  <g key={l.slug} className="call" onClick={() => goTo(l.entry)}>
                    <title>{l.title}</title>
                    <line x1={x + PART_W} y1={y + PART_H / 2} x2={cx - 10} y2={cy} stroke="var(--data)" strokeWidth="1" />
                    <circle cx={cx} cy={cy} r="10" fill="var(--panel)" stroke="var(--data)" strokeWidth="1.5" />
                    <text x={cx} y={cy + 4} fontSize="11" textAnchor="middle" fontWeight="600" className="d num">{l.n}</text>
                  </g>
                )
              })}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
const cutT = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s)

export function Atlas() {
  const [sel, setSel] = useState<string | null>(subjects[0].slug)
  return (
    <div className="cw-atlas">
      <div className="cw-list">
        {subjects.map((s) => {
          const Icon = ICONS[s.icon] ?? AtomIcon
          const on = sel === s.slug
          return (
            <section key={s.slug} className="cw-subj">
              <h3 style={{ fontSize: "1rem" }}>
                <button type="button" aria-expanded={on} aria-controls={`p-${s.slug}`} onClick={() => setSel(on ? null : s.slug)}>
                  <Icon size={28} aria-hidden style={{ color: "var(--data)" }} />
                  <span><span className="t">{s.title}</span><span className="b">{s.blurb}</span></span>
                  <CaretDownIcon className="car" size={16} aria-hidden />
                </button>
              </h3>
              {on && (
                <div id={`p-${s.slug}`} className="cw-panel">
                  {numbered(s).map((t) => (
                    <div key={t.slug}>
                      <h4><GoLink entry={byId.get(`${s.slug}/${t.slug}`)!}>{t.title}</GoLink></h4>
                      {t.subtopics.map((st) => (
                        <div key={st.slug}>
                          <p className="sub">{st.title}</p>
                          <ul>
                            {st.lessons.map((l) => (
                              <li key={l.slug}>
                                <GoLink entry={l.entry}>
                                  <span className="cw-n num">{l.n}</span>
                                  <span className="tt">{l.title}</span>
                                  <span className="cw-muted num" style={{ fontSize: "0.8rem" }}>{l.minutes} min</span>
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
            </section>
          )
        })}
      </div>
      <div className="cw-maps">
        {subjects.map((s) => (
          <div key={s.slug} className={`cw-map cw-plate${sel === s.slug ? " on" : ""}`}>
            <Assembly s={s} on={sel === s.slug} onSelect={() => setSel(sel === s.slug ? null : s.slug)} />
          </div>
        ))}
      </div>
    </div>
  )
}
