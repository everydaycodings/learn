// The tiny curve drawn as dots on a 17 by 17 clock grid. Shared by the hero, the clock figure, the hops and the stepper.
import { TINY, mul, points, type Point } from "@/lib/ecc"

export type Pt = { x: number; y: number }
export const NPTS: Pt[] = points(TINY).filter((p): p is NonNullable<Point> => p !== null).map((p) => ({ x: Number(p.x), y: Number(p.y) }))
/** kG for k = 1 to 18, in order: the whole trail of hops round the dots. */
export const TRAIL: Pt[] = Array.from({ length: 18 }, (_, i) => {
  const p = mul(TINY, BigInt(i + 1), TINY.g)!
  return { x: Number(p.x), y: Number(p.y) }
})
export const kOf = (p: Pt) => TRAIL.findIndex((t) => t.x === p.x && t.y === p.y) + 1

const CELL = 18, LEFT = 28, TOP = 12, SIZE = LEFT + 16 * CELL + 14
const px = (x: number) => LEFT + x * CELL
const py = (y: number) => TOP + (16 - y) * CELL

export type Mark = { at: Pt; label?: string; kind: "p" | "q" | "sum" | "cur" }

/** `trail` = how many hops of the trail to draw (0 to 18). `marks` are labelled rings. `onPick` makes the dots buttons. */
export function DotGrid({ trail = 0, marks = [], onPick, label, mirror, labelled = 0, className }: { trail?: number; marks?: Mark[]; onPick?: (p: Pt) => void; label: string; mirror?: boolean; labelled?: number; className?: string }) {
  const visited = new Set(TRAIL.slice(0, trail).map((t) => `${t.x},${t.y}`))
  const path = TRAIL.slice(0, trail).map((t, i) => `${i ? "L" : "M"}${px(t.x)} ${py(t.y)}`).join(" ")
  return (
    <svg className={`ec-dots${className ? " " + className : ""}`} viewBox={`0 0 ${SIZE} ${SIZE - 6}`} role="img" aria-label={label}>
      {[0, 4, 8, 12, 16].map((v) => (
        <g key={v} className="ec-tick">
          <line x1={px(v)} y1={py(0) + 4} x2={px(v)} y2={py(16) - 4} />
          <line x1={px(0) - 4} y1={py(v)} x2={px(16) + 4} y2={py(v)} />
          <text x={px(v)} y={py(0) + 18} textAnchor="middle">{v}</text>
          <text x={px(0) - 10} y={py(v) + 3} textAnchor="end">{v}</text>
        </g>
      ))}
      {mirror && <line className="ec-mirror" x1={px(0) - 4} x2={px(16) + 4} y1={(py(8) + py(9)) / 2} y2={(py(8) + py(9)) / 2} />}
      {path && <path className="ec-trail" d={path} />}
      {NPTS.map((p) => {
        const on = visited.has(`${p.x},${p.y}`)
        return <circle key={`${p.x},${p.y}`} className={`ec-dot${on ? " is-on" : ""}`} cx={px(p.x)} cy={py(p.y)} r={on ? 4.5 : 3.5} />
      })}
      {TRAIL.slice(0, Math.min(labelled, trail)).map((t, i) => (
        <text key={i} className="ec-kl" x={px(t.x) + 6} y={py(t.y) - 5}>{i + 1}G</text>
      ))}
      {marks.map((m) => (
        <g key={m.kind} className={`ec-mark is-${m.kind}`}>
          <circle cx={px(m.at.x)} cy={py(m.at.y)} r={m.kind === "sum" ? 8.5 : 7} />
          {m.label && <text x={px(m.at.x) + 10} y={py(m.at.y) - 8}>{m.label}</text>}
        </g>
      ))}
      {onPick && NPTS.map((p) => (
        <rect key={`h${p.x},${p.y}`} className="ec-hit" x={px(p.x) - CELL / 2} y={py(p.y) - CELL / 2} width={CELL} height={CELL} tabIndex={0} role="button"
          aria-label={`Point ${p.x}, ${p.y}${kOf(p) === 1 ? ", the generator G" : `, ${kOf(p)}G`}`}
          onClick={() => onPick(p)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(p) } }} />
      ))}
    </svg>
  )
}
