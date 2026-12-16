"use client"

import { useState } from "react"
import { subjects } from "@/lib/catalog"
import { entries, type Entry } from "@/lib/catalog"
import { hueOf, kids, symbolOf } from "./data"
import { useGoTo } from "@/components/search-command"

const C = 260
const R = [0, 105, 170, 232]
// Rounded so server and client trig agree (avoids hydration mismatch on SVG coords).
const pt = (a: number, r: number) => [Math.round((C + r * Math.cos(a)) * 100) / 100, Math.round((C + r * Math.sin(a)) * 100) / 100] as const

type Node = { e: Entry; a: number; r: number; parent?: Node }

/** Electron-shell map: subject at the nucleus, topics, subtopics and lessons on rings 1-3. */
export function Shell({ slug }: { slug: string }) {
  const go = useGoTo()
  const [cap, setCap] = useState<Entry | null>(null)
  const subject = subjects.find((s) => s.slug === slug) ?? subjects[0]
  const root = entries.find((e) => e.id === subject.slug)!
  const nodes: Node[] = []
  const leaves = entries.filter((e) => e.kind === "lesson" && e.subject === subject)
  let i = 0
  const place = (e: Entry, depth: number, parent?: Node): Node => {
    const ks = kids(e)
    const n: Node = { e, a: 0, r: R[depth], parent }
    const cs = ks.map((k) => place(k, depth + 1, n))
    n.a = cs.length ? cs.reduce((s, c) => s + c.a, 0) / cs.length : -Math.PI / 2 + (2 * Math.PI * (i++ + 0.5)) / leaves.length
    nodes.push(n)
    return n
  }
  place(root, 0)
  const shown = cap ?? root
  return (
    <div className="pt-shell" style={{ "--h": hueOf(slug) } as React.CSSProperties}>
      <svg viewBox="0 0 520 520" role="group" aria-label={`${subject.title} knowledge map: topics, subtopics and lessons`}>
        {R.slice(1).map((r) => <circle key={r} cx={C} cy={C} r={r} className="ring" />)}
        {nodes.filter((n) => n.parent).map((n) => {
          const [x1, y1] = pt(n.a, n.r), [x2, y2] = pt(n.parent!.a, n.parent!.r)
          return <line key={n.e.id} x1={x1} y1={y1} x2={x2} y2={y2} className="edge" />
        })}
        {nodes.map((n) => {
          const [x, y] = pt(n.a, n.r)
          const d = n.e.kind === "subject" ? 34 : n.e.kind === "topic" ? 13 : n.e.kind === "subtopic" ? 9 : 6.5
          const right = Math.cos(n.a) >= 0
          return (
            <a
              key={n.e.id}
              href={n.e.href}
              aria-label={`${n.e.kind}: ${n.e.title}`}
              className="node"
              data-kind={n.e.kind}
              onMouseEnter={() => setCap(n.e)}
              onFocus={() => setCap(n.e)}
              onBlur={() => setCap(null)}
              onMouseLeave={() => setCap(null)}
              onClick={(ev) => { ev.preventDefault(); go(n.e) }}
            >
              <circle cx={x} cy={y} r={Math.max(d + 6, 14)} className="hit" />
              <circle cx={x} cy={y} r={d} className="dot" />
              {n.e.kind === "subject" && <text x={x} y={y + 8} textAnchor="middle" className="nuc">{symbolOf(n.e.id)}</text>}
              {n.e.kind === "topic" && (
                <text x={x + (right ? 20 : -20)} y={y + 5} textAnchor={right ? "start" : "end"} className="lbl">{n.e.title}</text>
              )}
            </a>
          )
        })}
      </svg>
      <div className="pt-cap" aria-live="polite">
        <p className="pt-cap-path">{shown.path.length ? shown.path.join(" / ") : "subject"}</p>
        <p className="pt-cap-title">{shown.title}</p>
        <p>{shown.summary ?? `${kids(shown).length} items inside`}</p>
        {shown.lesson && <p className="pt-mono">{shown.lesson.minutes} min</p>}
      </div>
    </div>
  )
}
