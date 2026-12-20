// The 1600-bit state as 25 lanes. Each lane is one tile of 8 x 8 bits (bit 0 top left). Blue bits changed since `prev`.
import type { Lanes } from "@/lib/sha3"

const CELL = 4, TILE = 8 * CELL, GAP = 4, SIDE = 5 * TILE + 4 * GAP

export function Tiles({ state, prev, rate = 0, outLanes = 0, labels, label }: { state: Lanes; prev?: Lanes; rate?: number; outLanes?: number; labels?: (i: number) => string; label: string }) {
  return (
    <svg className="s3-tiles" viewBox={`0 0 ${SIDE} ${SIDE}`} role="img" aria-label={label}>
      {state.map((lane, i) => {
        const x = (i % 5) * (TILE + GAP), y = Math.floor(i / 5) * (TILE + GAP)
        let on = "", ch = ""
        for (let z = 0; z < 64; z++) {
          const bit = (lane >> BigInt(z)) & 1n, was = prev ? (prev[i] >> BigInt(z)) & 1n : bit
          const cell = `M${x + (z & 7) * CELL} ${y + (z >> 3) * CELL}h${CELL}v${CELL}h-${CELL}z`
          if (bit !== was) ch += cell
          else if (bit) on += cell
        }
        const frame = outLanes && i < outLanes ? "is-out" : rate ? (i < rate ? "is-rate" : "is-cap") : ""
        return (
          <g key={i} className="s3-tile">
            <rect className="s3-tile-bg" x={x} y={y} width={TILE} height={TILE} />
            <path className="s3-on" d={on} />
            <path className="s3-ch" d={ch} />
            <rect className={`s3-frame ${frame}`} x={x} y={y} width={TILE} height={TILE} />
            {labels && <text className="s3-tl" x={x + 2} y={y + 8}>{labels(i)}</text>}
          </g>
        )
      })}
    </svg>
  )
}
