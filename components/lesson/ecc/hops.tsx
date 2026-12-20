"use client"
// Hops on the dots: a private key is how many hops, a public key is where you land. Then two people do it and meet.
import { useId, useState } from "react"
import { TINY, mul, type Point } from "@/lib/ecc"
import { DotGrid, TRAIL, type Mark } from "./dots"
import "./ecc.css"

const at = (k: number) => {
  const m = mul(TINY, BigInt(k), TINY.g)
  return m ? { x: Number(m.x), y: Number(m.y) } : null
}
const show = (p: { x: number; y: number } | null) => (p ? `(${p.x}, ${p.y})` : "infinity")

/** Slide the number of hops, see the dot you land on. */
export function Hops() {
  const id = useId()
  const [d, setD] = useState(7)
  const Q = TRAIL[d - 1]
  return (
    <section className="ec-fig u-panel" aria-label="Hop the generator round the dots">
      <div className="ec-clock-in">
        <DotGrid trail={d} marks={[{ kind: "cur", at: Q, label: `${d}G` }]} label={`G hopped ${d} times lands on ${show(Q)}`} />
        <div className="ec-clock-side">
          <div className="u-field">
            <label htmlFor={id}>Private key (hops): {d}</label>
            <input id={id} className="u-range" type="range" min={1} max={18} value={d} onChange={(e) => setD(+e.target.value)} aria-valuetext={`${d} hops`} />
          </div>
          <div className="u-stats" role="status" aria-live="polite">
            <p><b className="num">{d}</b><span>hops: the private key</span></p>
            <p><b className="num mono">{show(Q)}</b><span>where you land: the public key</span></p>
          </div>
          <p className="u-cap">Going forward is one pass of the doubling trick. Going back means finding which of the 18 trails ends on this dot. With 18 dots you can just look. With about 2²⁵⁶ (a number with 78 digits) you cannot.</p>
        </div>
      </div>
    </section>
  )
}

/** Alice and Bob each pick a number of hops, send only where they landed, and arrive at the same dot. */
export function Exchange() {
  const ida = useId(), idb = useId()
  const [a, setA] = useState(5)
  const [b, setB] = useState(3)
  const A = TRAIL[a - 1], B = TRAIL[b - 1]
  const S = at(a * b)
  const T = at(b * a)
  const marks: Mark[] = [{ kind: "p", at: A, label: "A" }, { kind: "q", at: B, label: "B" }, ...(S ? [{ kind: "sum" as const, at: S, label: "S" }] : [])]
  return (
    <section className="ec-fig u-panel" aria-label="Two people agree on a point">
      <div className="ec-clock-in">
        <DotGrid marks={marks} label={`Alice's public point ${show(A)}, Bob's public point ${show(B)}, and the shared point ${show(S)}`} />
        <div className="ec-clock-side">
          <div className="ec-pair">
            <div className="u-field"><label htmlFor={ida}>Alice&apos;s private key: {a}</label><input id={ida} className="u-range" type="range" min={1} max={18} value={a} onChange={(e) => setA(+e.target.value)} aria-valuetext={`${a} hops`} /></div>
            <div className="u-field"><label htmlFor={idb}>Bob&apos;s private key: {b}</label><input id={idb} className="u-range" type="range" min={1} max={18} value={b} onChange={(e) => setB(+e.target.value)} aria-valuetext={`${b} hops`} /></div>
          </div>
          <dl className="ec-dl" role="status" aria-live="polite">
            <div><dt>Alice sends A = {a}G</dt><dd className="mono">{show(A)}</dd></div>
            <div><dt>Bob sends B = {b}G</dt><dd className="mono">{show(B)}</dd></div>
            <div><dt>Alice hops B {a} times</dt><dd className="mono">{show(ptOf(mul(TINY, BigInt(a), { x: BigInt(B.x), y: BigInt(B.y) })))}</dd></div>
            <div><dt>Bob hops A {b} times</dt><dd className="mono">{show(ptOf(mul(TINY, BigInt(b), { x: BigInt(A.x), y: BigInt(A.y) })))}</dd></div>
          </dl>
          <p className="u-verdict">{show(S) === show(T) ? `Both land on ${show(S)}, which is ${(a * b) % 19}G.` : ""}</p>
        </div>
      </div>
    </section>
  )
}

const ptOf = (m: Point) => (m ? { x: Number(m.x), y: Number(m.y) } : null)
