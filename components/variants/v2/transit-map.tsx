"use client"

import Link from "next/link"
import { useSyncExternalStore, type CSSProperties } from "react"
import { subjects, type Subject } from "@/lib/catalog"

const W = 1000
const ROW = 84
const TOP = 56
const CHIP_W = 176

type Stop = { id: string; title: string; x: number; kind: "topic" | "sub"; href: string }
type LineModel = { subject: Subject; i: number; y: number; d: string; stops: Stop[]; yS: number }

/** Deterministic layout: one row per subject, 45° jog after the line header on every second line. */
function layout(): LineModel[] {
  return subjects.map((subject, i) => {
    const y = TOP + i * ROW
    const dy = i % 2 ? 22 : 0
    const yS = y + dy
    const stops: Stop[] = []
    let x = 300
    for (const t of subject.topics) {
      const th = `/learn/${subject.slug}/${t.slug}`
      stops.push({ id: `${subject.slug}/${t.slug}`, title: t.title, x, kind: "topic", href: th })
      t.subtopics.forEach((st, j) =>
        stops.push({ id: `${subject.slug}/${t.slug}/${st.slug}`, title: st.title, x: x + 60 * (j + 1), kind: "sub", href: `${th}/${st.slug}` })
      )
      x += 60 * t.subtopics.length + 120
    }
    const xe = x - 60
    const x0 = CHIP_W + 16
    const d = `M${x0} ${y}H${x0 + 20}L${x0 + 20 + dy} ${yS}H${xe}L${xe + dy} ${y}H${xe + dy + 36}`
    return { subject, i, y, yS, d, stops }
  })
}
const lines = layout()
export const MAP_H = TOP + (subjects.length - 1) * ROW + 56

const subscribe = (cb: () => void) => {
  const m = window.matchMedia("(prefers-reduced-motion: reduce)")
  m.addEventListener("change", cb)
  return () => m.removeEventListener("change", cb)
}
export const useReducedMotion = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => true)

type Props = {
  hit: Set<string> // ids of matched nodes and their ancestors
  lineHit: Set<string> // subject slugs matched as a whole
  active: number | null
  onSelect: (i: number | null) => void
}

export function TransitMap({ hit, lineHit, active, onSelect }: Props) {
  const reduced = useReducedMotion()
  const searching = hit.size > 0
  return (
    <div
      role="region"
      aria-label="Knowledge map: subjects as lines, topics as stations"
      tabIndex={0}
      className="overflow-x-auto rounded-sm border border-(--rule) bg-(--g)"
    >
      <svg viewBox={`0 0 ${W} ${MAP_H}`} className="block h-auto w-full min-w-[860px]" role="group" aria-label="Transit map of the catalog">
        {lines.map(({ subject, i, y, yS, d, stops }) => {
          const isActive = active === i
          const lineDim = (active !== null && !isActive) || (searching && !hit.has(subject.slug))
          const style = { "--c": `var(--l${i})`, "--i": i } as CSSProperties
          return (
            <g key={subject.slug} style={style} className={`lineg ${lineDim ? "dim" : ""}`} aria-hidden={lineDim && active !== null && !isActive ? true : undefined}>
              <path d={d} pathLength={1} fill="none" stroke="var(--c)" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" className="draw" />
              <g
                className="chip-g"
                role="button"
                tabIndex={0}
                aria-pressed={isActive}
                aria-label={`${subject.title} line${isActive ? ", isolated; press to show all lines" : ", press to isolate"}`}
                onClick={() => onSelect(isActive ? null : i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    onSelect(isActive ? null : i)
                  }
                }}
              >
                <rect x={8} y={y - 16} width={CHIP_W} height={32} rx={8} fill="var(--c)" stroke="transparent" />
                <text x={8 + CHIP_W / 2} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--on)">
                  {subject.title}
                </text>
              </g>
              {stops.map((s) => {
                const lit = searching && (hit.has(s.id) || lineHit.has(subject.slug))
                const faded = searching && !lit
                const route = `${subject.title} › ${s.title}`
                return (
                  <Link
                    key={s.id}
                    href={s.href}
                    aria-label={`${route}${s.kind === "sub" ? ", stop" : ", station"}`}
                    tabIndex={active !== null && !isActive ? -1 : undefined}
                    className={`stn ${lit ? "lit" : ""} ${faded ? "faint" : ""}`}
                  >
                    <title>{route}</title>
                    <g className="pop">
                      {s.kind === "topic" ? (
                        <>
                          <circle cx={s.x} cy={yS} r={14} className="stn-pulse" />
                          <circle cx={s.x} cy={yS} r={15} className="stn-hover" />
                          <circle cx={s.x} cy={yS} r={9} className="stn-ring" />
                          <text x={s.x} y={yS - 24} textAnchor="middle" className="stn-label">
                            {s.title}
                          </text>
                        </>
                      ) : (
                        <>
                          <circle cx={s.x} cy={yS} r={9} className="stn-pulse" />
                          <circle cx={s.x} cy={yS} r={10} className="stn-hover" />
                          <circle cx={s.x} cy={yS} r={5} className="stn-ring" strokeWidth={3} />
                        </>
                      )}
                    </g>
                  </Link>
                )
              })}
              {!reduced && (
                <g aria-hidden="true" pointerEvents="none">
                  <g>
                    <animateMotion dur={`${16 + i * 3}s`} begin={`${2 + i * 0.6}s`} repeatCount="indefinite" path={d} rotate="auto" keyPoints="0;1;0" keyTimes="0;0.5;1" calcMode="linear" />
                    <rect x={-15} y={-7} width={30} height={14} rx={5} fill="#fff" stroke="#13161b" strokeWidth={2.5} />
                    <rect x={-9} y={-3} width={6} height={5} rx={1.5} fill="var(--c)" />
                    <rect x={3} y={-3} width={6} height={5} rx={1.5} fill="var(--c)" />
                  </g>
                </g>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
