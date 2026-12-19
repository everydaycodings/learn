// The one 4×4 AES state diagram used by every lesson figure (nutshell, deep dive, stepper).
// Bytes are drawn column-major like FIPS-197: byte i sits at row i % 4, column floor(i / 4).
// Movement is CSS only: pass `moveFrom` and each cell slides in from its old position.
import type { Bytes } from "@/lib/aes"
import "./state-grid.css"

export type Tone = "data" | "key" | "lock"

type Props = {
  bytes: Bytes
  label: string // accessible name, e.g. "State after ShiftRows, round 1"
  tone?: Tone
  highlight?: number[] // cell indices drawn emphasised
  dim?: number[] // cell indices drawn faded
  moveFrom?: number[] // moveFrom[i] = old index of the byte now at i (ShiftRows)
  changed?: boolean[] // cells that just changed value flash once
  animKey?: string | number // change to replay the movement/flash
  compact?: boolean
  ring?: number // cell index of "our byte": drawn with a blue outline that travels with the cell
}

const CELL = 44, GAP = 6, PAD = 2
const SIZE = 4 * CELL + 3 * GAP + 2 * PAD
const pos = (i: number) => ({ x: PAD + Math.floor(i / 4) * (CELL + GAP), y: PAD + (i % 4) * (CELL + GAP) })
const hex = (b: number) => b.toString(16).padStart(2, "0")

export function StateGrid({ bytes, label, tone = "data", highlight, dim, moveFrom, changed, animKey, compact, ring }: Props) {
  return (
    <figure className={`sg sg-${tone}${compact ? " sg-compact" : ""}`}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${label}: ${bytes.map(hex).join(" ")}${ring === undefined ? "" : `. Our byte is outlined: ${hex(bytes[ring])}`}`} key={animKey}>
        {bytes.map((b, i) => {
          const { x, y } = pos(i)
          const from = moveFrom ? pos(moveFrom[i]) : null
          const style = from ? ({ "--dx": `${from.x - x}px`, "--dy": `${from.y - y}px` } as React.CSSProperties) : undefined
          const cls = [
            "sg-cell",
            highlight?.includes(i) && "is-hot",
            dim?.includes(i) && "is-dim",
            from && (from.x !== x || from.y !== y) && "is-moving",
            changed?.[i] && "is-changed",
          ]
            .filter(Boolean)
            .join(" ")
          return (
            <g key={i} className={cls} style={style} transform={`translate(${x} ${y})`}>
              <g className="sg-move">
                <rect width={CELL} height={CELL} rx={7} />
                {ring === i && <rect className="sg-ring" x={-3} y={-3} width={CELL + 6} height={CELL + 6} rx={10} />}
                <text x={CELL / 2} y={CELL / 2} dominantBaseline="central" textAnchor="middle">
                  {hex(b)}
                </text>
              </g>
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
