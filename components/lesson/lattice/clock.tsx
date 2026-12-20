// A clock of Q = 97 positions drawn as SVG: 0 at the top, positions run clockwise.
// Hands show values; the two bands show where a leftover reads as 0 and where it reads as 1.
import { Q } from "@/lib/lattice"

export type Hand = { at: number; label: string; tone?: "data" | "key" | "lock" | "ghost" }
const C = 120
const R = 90
const f = (n: number) => n.toFixed(1)
const pt = (r: number, x: number) => { const a = (2 * Math.PI * x) / Q; return [f(C + r * Math.sin(a)), f(C - r * Math.cos(a))] }
const at = (r: number, x: number) => pt(r, x).join(" ")
/** A thick arc along the rim from position `from` to position `to`, going clockwise. */
const arc = (from: number, to: number, r = R) => `M ${at(r, from)} A ${r} ${r} 0 ${(to - from) / Q > 0.5 ? 1 : 0} 1 ${at(r, to)}`

export function Clock({ hands, bands = false, err, label }: { hands: Hand[]; bands?: boolean; err?: [number, number]; label: string }) {
  return (
    <svg className="lt-clock" viewBox="0 0 240 240" role="img" aria-label={label}>
      {bands && (
        <>
          <path className="lt-band lt-band-0" d={arc(-24.5, 24.5)} />
          <path className="lt-band lt-band-1" d={arc(24.5, 72.5)} />
          <rect className="lt-sw lt-band-0f" x={4} y={6} width={10} height={10} />
          <text className="lt-bandname" x={18} y={15}>reads 0</text>
          <rect className="lt-sw lt-band-1f" x={4} y={224} width={10} height={10} />
          <text className="lt-bandname" x={18} y={233}>reads 1</text>
        </>
      )}
      <circle className="lt-rim" cx={C} cy={C} r={R} />
      {Array.from({ length: Q }, (_, x) => {
        const major = x === 0 || x === 48
        const [x1, y1] = pt(R - (major ? 8 : 4), x), [x2, y2] = pt(R, x)
        return <line key={x} className={major ? "lt-tick is-major" : "lt-tick"} x1={x1} y1={y1} x2={x2} y2={y2} />
      })}
      <text className="lt-num" x={C} y={C - R - 10} textAnchor="middle">0</text>
      <text className="lt-num" x={C} y={C + R + 20} textAnchor="middle">48</text>
      {err && <path className="lt-err" d={arc(Math.min(...err), Math.max(...err), R - 14)} />}
      {hands.map((h, i) => {
        const [x, y] = pt(R - 18, h.at), [lx, ly] = pt(R - 34, h.at)
        return (
          <g key={i} className={`lt-hand lt-hand-${h.tone ?? "data"}`}>
            <line x1={C} y1={C} x2={x} y2={y} />
            <circle cx={x} cy={y} r={5} />
            {h.label && <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle">{h.label}</text>}
          </g>
        )
      })}
      <circle className="lt-pin" cx={C} cy={C} r={3} />
    </svg>
  )
}
