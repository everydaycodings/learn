"use client"
// Twenty-six bars, one per letter. `marks` draws a short line over each bar (the English frequencies), `hot` outlines one letter.
import { letter } from "./data"
import "./classical.css"

const W = 10 // width of one letter's slot, in viewBox units
const H = 56 // tallest bar

export function Bars({ shares, marks, hot, max = 0.14, tone = "data", label }: { shares: number[]; marks?: number[]; hot?: number; max?: number; tone?: "data" | "lock"; label: string }) {
  const y = (v: number) => Math.round((64 - Math.min(v / max, 1) * H) * 10) / 10
  return (
    <svg className={`cls-bars cls-${tone}`} viewBox="0 0 260 82" role="img" aria-label={label}>
      <line x1="0" x2="260" y1="64.5" y2="64.5" className="cls-axis" />
      {shares.map((v, i) => (
        <g key={i} className={hot === i ? "is-hot" : undefined}>
          <rect x={i * W + 1} width={W - 2} y={y(v)} height={Math.round((64 - y(v)) * 10) / 10} className="cls-bar" />
          {marks && <line x1={i * W + 0.5} x2={i * W + W - 0.5} y1={y(marks[i])} y2={y(marks[i])} className="cls-mark" />}
          <text x={i * W + W / 2} y="77" textAnchor="middle" className="cls-ltr">{letter(i)}</text>
        </g>
      ))}
    </svg>
  )
}
