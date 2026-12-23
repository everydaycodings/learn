"use client"
// Level 4: break-it lab. Alice leaks alone, or Alice and Bob mix their copies; the reader and the nearest-session search try to name them.
import { useMemo, useState } from "react"
import { ALICE, BOB, EVENT_SEGMENTS, damage, extract, matches, mix, rank, schedule, sessions } from "@/lib/fwmark"
import "./fw.css"

const A = schedule(ALICE), B = schedule(BOB)
const LEAKS = [
  { id: "alone", name: "Alice leaks alone", leak: () => A },
  { id: "damaged", name: "Alice alone, damaged", leak: () => damage(A, 30) },
  { id: "alternate", name: "Alice and Bob, taking turns every segment", leak: () => mix(A, B, "alternate") },
  { id: "halves", name: "Alice and Bob, half each", leak: () => mix(A, B, "halves") },
]
const SIZES = [3, 100, 2000, 20000]
const label = (id: number) => (id === ALICE ? "alice" : id === BOB ? "bob" : "stranger")

export function CollusionLab() {
  const [k, setK] = useState(2)
  const [size, setSize] = useState(2000)
  const leak = useMemo(() => LEAKS[k].leak(), [k])
  const e = extract(leak)
  const ranked = useMemo(() => rank(leak, sessions(size)), [leak, size])
  const pos = (id: number) => ranked.findIndex((r) => r.id === id) + 1
  const best = ranked.find((r) => r.id !== ALICE && r.id !== BOB)
  const top = ranked.slice(0, 4)
  const verdict =
    k < 2
      ? `The reader ${e.id === ALICE ? "names alice, and the nearest-session search agrees" : "names nobody"}. Alice agrees with ${matches(leak, A)} readable segments, the best stranger with ${best?.agree ?? "none"}.`
      : `The reader names ${e.id === null ? "nobody" : `session ${e.id}`}. By nearest session, alice is number ${pos(ALICE)} and bob number ${pos(BOB)} of ${size}. ${best && best.agree >= Math.min(matches(leak, A), matches(leak, B)) ? `A stranger agrees with ${best.agree} segments, at least as many as the colluder who agrees least (${Math.min(matches(leak, A), matches(leak, B))}), so the trace cannot be trusted.` : "Both colluders rank above every stranger here, but the margin is small."}`
  return (
    <div className="u-panel">
      <fieldset className="fw-opts">
        <legend>Who leaked</legend>
        <div className="fw-btns" role="group" aria-label="Who leaked">
          {LEAKS.map((l, i) => <button key={l.id} type="button" className="u-btn-quiet" aria-pressed={k === i} onClick={() => setK(i)}>{l.name}</button>)}
        </div>
      </fieldset>
      <fieldset className="fw-opts">
        <legend>Sessions the service compares against</legend>
        <div className="fw-btns" role="group" aria-label="Number of sessions">
          {SIZES.map((n) => <button key={n} type="button" className="u-btn-quiet" aria-pressed={size === n} onClick={() => setSize(n)}>{n.toLocaleString("en")}</button>)}
        </div>
      </fieldset>
      <ul className="fw-rows">
        <li><span className="fw-l">Plain reader</span><span>{e.id !== null ? `session ${e.id}` : e.unknown.length ? "unknown bits, no ID" : "all bits answered but the check fails, no ID"}</span></li>
        <li><span className="fw-l">Readable segments</span><span className="num">{e.readable} of {EVENT_SEGMENTS}</span></li>
      </ul>
      <p className="fw-lab">Sessions that agree with the leak most</p>
      <ol className="fw-rank">
        {top.map((r, i) => (
          <li key={r.id} className={r.id === ALICE || r.id === BOB ? "is-us" : ""}>
            <span className="num">{i + 1}</span><span>{label(r.id)} {r.id}</span><span className="num">{r.agree} of {e.readable}</span>
          </li>
        ))}
      </ol>
      <p className="fw-res u-verdict" role="status">{verdict}</p>
    </div>
  )
}
