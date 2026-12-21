"use client"
// Level 1 figure: points and curves, with ordinary numbers. Two shares fit a curve for every guess; three leave one.
import { useId, useState } from "react"
import { P, SECRET, SHARES } from "@/lib/shamir"
import { NAMES } from "./data"
import "./shm.css"

const W = 480, H = 270, L = 46, B = 30, T = 12, R = 14
const XMAX = 5.4, YMAX = 3200
const px = (x: number) => (L + (x / XMAX) * (W - L - R)).toFixed(1)
const py = (y: number) => (T + (1 - y / YMAX) * (H - T - B)).toFixed(1)
const REAL = [SHARES[0], SHARES[1], SHARES[2]].map((s) => ({ x: s.x, y: s.y })) // 1379, 1634, 1999: below 2087, so the ordinary curve and the shares agree here

/** The one curve s + a1 x + a2 x^2 through (1, y1) and (2, y2), in ordinary numbers. */
export function ordinaryCurve(s: number) {
  const a2 = (REAL[1].y - 2 * REAL[0].y + s) / 2
  return { a1: REAL[0].y - s - a2, a2 }
}
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
const sgn = (n: number) => (n < 0 ? `− ${fmt(-n)}` : `+ ${fmt(n)}`)

export function CurveLab() {
  const uid = useId()
  const [three, setThree] = useState(false)
  const [guess, setGuess] = useState(500)
  const s = three ? SECRET : guess
  const { a1, a2 } = ordinaryCurve(s)
  const path = Array.from({ length: 55 }, (_, i) => {
    const x = (i * XMAX) / 54
    return `${i ? "L" : "M"}${px(x)} ${py(s + a1 * x + a2 * x * x)}`
  }).join(" ")
  const held = three ? REAL : REAL.slice(0, 2)
  return (
    <section className="shm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Curves through shares, drawn with ordinary numbers</p>
      <div className="shm-btns" role="group" aria-label="How many shares you hold">
        <button type="button" className="u-btn-quiet" aria-pressed={!three} onClick={() => setThree(false)}>I hold 2 shares</button>
        <button type="button" className="u-btn-quiet" aria-pressed={three} onClick={() => setThree(true)}>I hold 3 shares</button>
      </div>
      <svg className="shm-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={three ? "Three points and the one curve through them, meeting the left edge at 1234" : `Two points and a curve through them that meets the left edge at your guess, ${guess}`}>
        <defs><clipPath id={`${uid}-c`}><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath></defs>
        {[0, 1000, 2000, 3000].map((v) => (
          <g key={v}><line className="shm-grid" x1={L} x2={W - R} y1={py(v)} y2={py(v)} /><text x={L - 6} y={Number(py(v)) + 4} textAnchor="end">{v}</text></g>
        ))}
        {[0, 1, 2, 3, 4, 5].map((v) => (
          <g key={v}><line className="shm-ax" x1={px(v)} x2={px(v)} y1={H - B} y2={H - B + 4} /><text x={px(v)} y={H - B + 17} textAnchor="middle">{v}</text></g>
        ))}
        <line className="shm-ax" x1={L} x2={L} y1={T} y2={H - B} />
        <line className="shm-ax" x1={L} x2={W - R} y1={H - B} y2={H - B} />
        <text x={W - R} y={H - 2} textAnchor="end">x, the position</text>
        <g clipPath={`url(#${uid}-c)`}><path className="shm-curve" d={path} /></g>
        {held.map((h) => (
          <g key={h.x} className="shm-pt"><rect x={Number(px(h.x)) - 5} y={Number(py(h.y)) - 5} width={10} height={10} /><text x={Number(px(h.x)) + 9} y={Number(py(h.y)) + 16}>{NAMES[h.x - 1]} ({h.x}, {h.y})</text></g>
        ))}
        <g className="shm-key"><circle cx={px(0)} cy={py(s)} r={6} /><text className="shm-keylabel" x={Number(px(0)) + 10} y={Number(py(s)) - 8}>secret {s}</text></g>
      </svg>
      {three ? (
        <p className="u-verdict" role="status">Three points leave one curve: {SECRET} {sgn(a1)}x {sgn(a2)}x². It meets the left edge at {SECRET}. That is the secret.</p>
      ) : (
        <>
          <div className="u-field">
            <label htmlFor={`${uid}-g`}>A guess for the secret: {guess}</label>
            <input id={`${uid}-g`} className="u-range" type="range" min={0} max={P - 1} value={guess} onChange={(e) => setGuess(+e.target.value)} aria-valuetext={`Guess ${guess}`} />
          </div>
          <p className="u-verdict" role="status">The curve {guess} {sgn(a1)}x {sgn(a2)}x² passes through both points. Move the guess: another curve fits just as well. Two points do not say which secret is real.</p>
        </>
      )}
      <p className="shm-note">Drawn with ordinary numbers. A curve that leaves the box is cut off at the edge. Level 2 puts the numbers on a clock of {P}.</p>
    </section>
  )
}
