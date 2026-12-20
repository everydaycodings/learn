"use client"
// Add any two points of the tiny curve and see the working, with the numbers on the clock of 17.
import { useId, useState } from "react"
import { TINY, add, inv, mod, slope, type Point } from "@/lib/ecc"
import { DotGrid, TRAIL, kOf, type Pt, type Mark } from "./dots"
import "./ecc.css"

const toPoint = (p: Pt): Point => ({ x: BigInt(p.x), y: BigInt(p.y) })
const name = (p: Pt) => `${kOf(p)}G = (${p.x}, ${p.y})`

/** The working of P + Q on the clock, as lines of plain text. */
export function working(P: Pt, Q: Pt): { lines: string[]; sum: Pt | null } {
  const p = toPoint(P)!, q = toPoint(Q)!
  const sum = add(TINY, p, q)
  const out = sum ? { x: Number(sum.x), y: Number(sum.y) } : null
  if (P.x === Q.x && (P.y + Q.y) % 17 === 0) return { lines: [`Same x, and ${P.y} + ${Q.y} = ${P.y + Q.y}, which is 0 on the clock. The two points are mirror images, so the line between them is vertical.`, "P + Q = the point at infinity."], sum: null }
  const m = Number(slope(TINY, p!, q!))
  const same = P.x === Q.x
  const num = same ? 3 * P.x * P.x + 2 : Q.y - P.y
  const den = same ? 2 * P.y : Q.x - P.x
  const lines = [
    same ? `Tangent slope = (3 × ${P.x}² + 2) ÷ (2 × ${P.y}) = ${num} ÷ ${den}` : `Slope = (${Q.y} − ${P.y}) ÷ (${Q.x} − ${P.x}) = ${num} ÷ ${den}`,
    `On the clock ${mod(BigInt(den), 17n)} has the inverse ${inv(BigInt(den), 17n)}, so the slope is ${mod(BigInt(num), 17n)} × ${inv(BigInt(den), 17n)} = ${m} (mod 17)`,
    `x = ${m}² − ${P.x} − ${Q.x} = ${m * m - P.x - Q.x} → ${out!.x}`,
    `y = ${m} × (${P.x} − ${out!.x}) − ${P.y} = ${m * (P.x - out!.x) - P.y} → ${out!.y}`,
    `P + Q = (${out!.x}, ${out!.y}), which is ${kOf(out!)}G`,
  ]
  return { lines, sum: out }
}

export function ClockAdd() {
  const uid = useId()
  const [pi, setPi] = useState(0) // index into TRAIL
  const [qi, setQi] = useState(1)
  const [next, setNext] = useState<"p" | "q">("p")
  const P = TRAIL[pi], Q = TRAIL[qi]
  const w = working(P, Q)
  const marks: Mark[] = [{ kind: "p", at: P, label: "P" }, { kind: "q", at: Q, label: "Q" }, ...(w.sum ? [{ kind: "sum" as const, at: w.sum, label: "P+Q" }] : [])]
  const pick = (p: Pt) => { const i = TRAIL.findIndex((t) => t.x === p.x && t.y === p.y); if (next === "p") { setPi(i); setNext("q") } else { setQi(i); setNext("p") } }
  const sel = (id: string, label: string, v: number, set: (n: number) => void) => (
    <div className="u-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={v} onChange={(e) => set(+e.target.value)}>
        {TRAIL.map((t, i) => <option key={i} value={i}>{name(t)}</option>)}
      </select>
    </div>
  )
  return (
    <section className="ec-fig u-panel ec-clock" aria-label="Add two points of the tiny curve on a clock of 17">
      <div className="ec-clock-in">
        <DotGrid marks={marks} onPick={pick} mirror label="The 18 points of the tiny curve; P, Q and their sum are ringed. Use the lists to choose points, or press a dot." />
        <div className="ec-clock-side">
          <div className="ec-pair">{sel(`${uid}p`, "Point P", pi, setPi)}{sel(`${uid}q`, "Point Q", qi, setQi)}</div>
          <p className="u-cap">Or press a dot: the next press sets {next === "p" ? "P" : "Q"}. The dashed line is the mirror: a point and the dot straight across it add to infinity.</p>
          <ol className="ec-work mono" role="status" aria-live="polite" aria-label="Working">
            {w.lines.map((l, i) => <li key={i}>{l}</li>)}
          </ol>
        </div>
      </div>
    </section>
  )
}
