"use client"
// The lattice picture: a grid of points made from two steps. A hidden point plus a small error is a target; the owner of a short, tidy
// pair of steps can round to the hidden point, a long, skewed pair of the same grid cannot.
import { useId, useState } from "react"
import "./lattice.css"

type V = [number, number]
const SHORT: [V, V] = [[3, 1], [-1, 3]] // two steps at right angles, each of length about 3.16
const LONG: [V, V] = [[1, 7], [0, 10]] // the same grid, described by longer, nearly parallel steps
const HIDDEN: V = [2, 4] // the point the owner knows (one step of each short vector)
const at = (basis: [V, V], i: number, j: number): V => [i * basis[0][0] + j * basis[1][0], i * basis[0][1] + j * basis[1][1]]
const POINTS: V[] = []
for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
  const p = at(SHORT, i, j)
  if (p[0] >= -4 && p[0] <= 12 && p[1] >= -2 && p[1] <= 14) POINTS.push(p)
}
/** Round the target to a point of the grid using the steps of `basis`: find how many of each step reach it, and round both counts. */
function round(basis: [V, V], t: V): V {
  const [[a, c], [b, d]] = basis // step 1 = (a, c), step 2 = (b, d)
  const det = a * d - b * c
  return at(basis, Math.round((t[0] * d - t[1] * b) / det), Math.round((a * t[1] - c * t[0]) / det))
}
const X = (x: number) => ((x + 4) * 15).toFixed(1)
const Y = (y: number) => (240 - (y + 2) * 15).toFixed(1)
const inside = (p: V) => p[0] >= -4 && p[0] <= 12 && p[1] >= -2 && p[1] <= 14
const dist = (p: V, q: V) => Math.hypot(p[0] - q[0], p[1] - q[1])
const same = (p: V, q: V) => p[0] === q[0] && p[1] === q[1]

export function LatticePicture() {
  const uid = useId()
  const [ex, setEx] = useState(0.6)
  const [ey, setEy] = useState(-0.4)
  const t: V = [HIDDEN[0] + ex, HIDDEN[1] + ey]
  const good = round(SHORT, t)
  const bad = round(LONG, t)
  const size = Math.hypot(ex, ey)

  return (
    <section className="lt-pic u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>The lattice picture: find the grid point closest to a blurred target</p>
      <svg className="lt-pic-svg" viewBox="0 0 240 240" role="img" aria-label={`A grid of points. The hidden point is at (2, 4). The target is the hidden point moved by (${ex.toFixed(1)}, ${ey.toFixed(1)}).`}>
        {POINTS.map((p, k) => <circle key={k} className="lt-dot" cx={X(p[0])} cy={Y(p[1])} r={2.5} />)}
        <line className="lt-pull" x1={X(HIDDEN[0])} y1={Y(HIDDEN[1])} x2={X(t[0])} y2={Y(t[1])} />
        <circle className="lt-hidden" cx={X(HIDDEN[0])} cy={Y(HIDDEN[1])} r={6} />
        {!same(bad, good) && inside(bad) && <circle className="lt-bad" cx={X(bad[0])} cy={Y(bad[1])} r={8} />}
        <circle className="lt-good" cx={X(good[0])} cy={Y(good[1])} r={10} />
        <rect className="lt-target" x={Number(X(t[0])) - 4} y={Number(Y(t[1])) - 4} width={8} height={8} />
      </svg>
      <div className="lt-pic-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-x`}>Error, left or right: {ex.toFixed(1)}</label>
          <input id={`${uid}-x`} className="u-range" type="range" min={-3} max={3} step={0.1} value={ex} onChange={(e) => setEx(+e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-y`}>Error, up or down: {ey.toFixed(1)}</label>
          <input id={`${uid}-y`} className="u-range" type="range" min={-3} max={3} step={0.1} value={ey} onChange={(e) => setEy(+e.target.value)} />
        </div>
        <ul className="lt-legend u-cap">
          <li><svg viewBox="0 0 14 14" aria-hidden><circle className="lt-hidden" cx="7" cy="7" r="5" /></svg> hidden grid point (2, 4)</li>
          <li><svg viewBox="0 0 14 14" aria-hidden><rect className="lt-target" x="3" y="3" width="8" height="8" /></svg> target: hidden point plus error</li>
          <li><svg viewBox="0 0 14 14" aria-hidden><circle className="lt-good" cx="7" cy="7" r="5" /></svg> short steps pick this point</li>
          <li><svg viewBox="0 0 14 14" aria-hidden><circle className="lt-bad" cx="7" cy="7" r="5" /></svg> long steps pick this point</li>
        </ul>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {`The error is ${size.toFixed(2)} long. With the short steps you land on (${good.join(", ")}), ${same(good, HIDDEN) ? "the hidden point." : `not the hidden point, which is ${dist(good, HIDDEN).toFixed(2)} away.`} With the long steps you land on (${bad.join(", ")}), ${same(bad, HIDDEN) ? "also the hidden point." : `${dist(bad, HIDDEN).toFixed(2)} away from the hidden point.`}`}
      </p>
    </section>
  )
}
