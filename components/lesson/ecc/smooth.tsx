"use client"
// The smooth picture: y² = x³ − 3x + 3 over the real numbers. It is the drawing that explains "add two points",
// not the thing real software uses (that is the dots on a clock, further down the page).
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { realAdd, type RealPoint } from "@/lib/ecc"
import "./ecc.css"

export const A = -3, B = 3
const W = 320, H = 280, S = 40, OX = 120, OY = 140 // viewBox size, pixels per unit, where (0, 0) sits
const sx = (x: number) => Math.round((OX + x * S) * 10) / 10
const sy = (y: number) => Math.round((OY - y * S) * 10) / 10
const f = (x: number) => x * x * x + A * x + B
// the leftmost x on the curve: the one real root of x³ − 3x + 3 (bisection, so the render is the same on server and client)
const X0 = (() => { let [lo, hi] = [-3, 0]; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m } return hi })()
const XMAX = 2.5 // the picture is cut off here; the curve goes on rising

const CURVE = (() => {
  // Closer together near X0, where the curve turns. Runs to x = 3, past the top of the picture, where the clip cuts it.
  const xs = Array.from({ length: 81 }, (_, i) => X0 + (3 - X0) * (i / 80) ** 2)
  const up = xs.map((x) => `${sx(x)} ${sy(Math.sqrt(Math.max(0, f(x))))}`)
  const down = xs.map((x) => `${sx(x)} ${sy(-Math.sqrt(Math.max(0, f(x))))}`).reverse()
  return "M" + down.join(" L") + " L" + up.join(" L") // right end, round the left turn, back to the right end: the ends stay open
})()

export type Spot = { x: number; s: 1 | -1 } // x, and whether the point is on the upper (+1) or lower (-1) half
const at = (p: Spot): RealPoint => ({ x: p.x, y: p.s * Math.sqrt(Math.max(0, f(p.x))) })
const fmt = (n: number) => (Math.abs(n) < 0.005 ? 0 : n).toFixed(2)
const pt = (p: RealPoint) => `(${fmt(p.x)}, ${fmt(p.y)})`
const inside = (p: RealPoint) => p.x >= -2.6 && p.x <= 5.0 && Math.abs(p.y) <= 3.5

export type Sum = ReturnType<typeof compute>
export function compute(p: Spot, q: Spot) {
  const P = at(p), Q = at(q)
  const r = realAdd(A, P, Q)
  return { P, Q, r, tangent: p.x === q.x && p.s === q.s }
}

/** What the figure says in words, for the live region and for readers who cannot see it. */
export function describe(c: Sum): string {
  if (!c.r) return `P = ${pt(c.P)} and Q = ${pt(c.Q)} are straight above each other, so the line through them is vertical and never meets the curve a third time. P + Q is the point at infinity.`
  const how = c.tangent ? `P and Q are the same point, so the line is the tangent at P, with slope ${fmt(c.r.m)}.` : `The line through P = ${pt(c.P)} and Q = ${pt(c.Q)} has slope ${fmt(c.r.m)}.`
  return `${how} It meets the curve again at R = ${pt(c.r.third)}. Reflect R in the x-axis: P + Q = ${pt(c.r.sum)}.`
}

/** The drawing alone. `steps`: 1 = the line and its third crossing R, 2 = also the reflection and the sum. */
export function SmoothSvg({ c, steps = 2, children, svgRef, ...rest }: { c: Sum; steps?: 0 | 1 | 2; children?: React.ReactNode; svgRef?: React.Ref<SVGSVGElement> } & React.SVGProps<SVGSVGElement>) {
  const uid = useId()
  const { P, Q, r } = c
  let line: React.ReactNode = null
  if (steps >= 1) {
    if (!r) line = <line className="ec-line" x1={sx(P.x)} x2={sx(P.x)} y1={0} y2={H} />
    else {
      const y = (x: number) => P.y + r.m * (x - P.x)
      line = <line className="ec-line" x1={sx(-3)} y1={sy(y(-3))} x2={sx(5)} y2={sy(y(5))} />
    }
  }
  return (
    <svg ref={svgRef} className="ec-smooth" viewBox={`0 0 ${W} ${H}`} {...rest}>
      <defs><clipPath id={`${uid}c`}><rect width={W} height={H} /></clipPath></defs>
      <g clipPath={`url(#${uid}c)`}>
        <line className="ec-axis" x1={0} x2={W} y1={OY} y2={OY} />
        <line className="ec-axis" x1={OX} x2={OX} y1={0} y2={H} />
        <path className="ec-curve" d={CURVE} />
        {line}
        {steps >= 2 && r && inside(r.third) && <line className="ec-drop" x1={sx(r.third.x)} y1={sy(r.third.y)} x2={sx(r.sum.x)} y2={sy(r.sum.y)} />}
        {steps >= 1 && r && inside(r.third) && (
          <g className="ec-third"><circle cx={sx(r.third.x)} cy={sy(r.third.y)} r={6} /><text x={sx(r.third.x) + 9} y={sy(r.third.y) - 7}>R</text></g>
        )}
        {steps >= 2 && r && inside(r.sum) && (
          <g className="ec-sum"><circle cx={sx(r.sum.x)} cy={sy(r.sum.y)} r={7} /><text x={sx(r.sum.x) + 10} y={sy(r.sum.y) - 8}>P+Q</text></g>
        )}
        <g className="ec-pt">
          <circle cx={sx(Q.x)} cy={sy(Q.y)} r={6} className={c.tangent ? "is-same" : undefined} /><text x={sx(Q.x) + 9} y={sy(Q.y) + 16}>Q</text>
          <circle cx={sx(P.x)} cy={sy(P.y)} r={6} /><text x={sx(P.x) - 18} y={sy(P.y) - 9}>P</text>
        </g>
      </g>
      {children}
    </svg>
  )
}

/** Drag P and Q along the curve, or move them with the arrow keys, and watch the sum. */
export function Smooth() {
  const uid = useId()
  const svg = useRef<SVGSVGElement>(null)
  const [p, setP] = useState<Spot>({ x: -1.5, s: 1 })
  const [q, setQ] = useState<Spot>({ x: 1, s: -1 })
  const [drag, setDrag] = useState<"p" | "q" | null>(null)
  const c = compute(p, q)
  const set = { p: setP, q: setQ }

  function toSpot(e: PointerEvent): Spot {
    const b = svg.current!.getBoundingClientRect()
    const x = ((e.clientX - b.left) / b.width) * W, y = ((e.clientY - b.top) / b.height) * H
    const mx = Math.min(XMAX, Math.max(X0, (x - OX) / S))
    return { x: mx, s: y <= OY ? 1 : -1 }
  }
  function key(which: "p" | "q", cur: Spot, e: KeyboardEvent) {
    const k = e.key
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(k)) return
    e.preventDefault()
    if (k === "ArrowUp") set[which]({ ...cur, s: 1 })
    else if (k === "ArrowDown") set[which]({ ...cur, s: -1 })
    else set[which]({ ...cur, x: Math.min(XMAX, Math.max(X0, Math.round((cur.x + (k === "ArrowRight" ? 0.1 : -0.1)) * 10) / 10)) })
  }
  const handle = (which: "p" | "q", s: Spot, name: string) => {
    const a = at(s)
    return (
      <circle
        key={which} className="ec-grab" cx={sx(a.x)} cy={sy(a.y)} r={22} tabIndex={0} role="slider" aria-label={`Point ${name}`}
        aria-orientation="horizontal" aria-valuemin={Math.ceil(X0 * 10) / 10} aria-valuemax={XMAX} aria-valuenow={Math.round(s.x * 100) / 100}
        aria-valuetext={`${name} at ${pt(a)}`} aria-describedby={`${uid}-hint`}
        onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); setDrag(which) }}
        onKeyDown={(e) => key(which, s, e)}
      />
    )
  }

  return (
    <section className="ec-fig u-panel" aria-label="Add two points on a smooth elliptic curve">
      <SmoothSvg
        c={c} svgRef={svg} role="group" aria-label="The curve y squared equals x cubed minus 3x plus 3, with points P and Q"
        onPointerMove={(e) => { if (drag) set[drag](toSpot(e)) }} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}
      >
        {handle("p", p, "P")}
        {handle("q", q, "Q")}
      </SmoothSvg>
      <p className="u-cap" id={`${uid}-hint`}>Drag P or Q along the curve. With the keyboard, focus a point and press ← → to slide it and ↑ ↓ to move it to the top or bottom half.</p>
      <div className="ec-row">
        <button type="button" className="u-btn-quiet" onClick={() => setQ({ ...p })}>Put Q on P</button>
        <button type="button" className="u-btn-quiet" onClick={() => setQ({ x: p.x, s: p.s === 1 ? -1 : 1 })}>Put Q under P</button>
        <button type="button" className="u-link" onClick={() => { setP({ x: -1.5, s: 1 }); setQ({ x: 1, s: -1 }) }}>Reset</button>
      </div>
      <p className="u-verdict ec-says" role="status" aria-live="polite">{describe(c)}</p>
    </section>
  )
}
