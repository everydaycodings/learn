// The 4×4 grid of 32-bit words ChaCha works on. Words are drawn row by row, like the standard prints them.
import { word } from "@/lib/chacha"
import "./cc.css"

export type CcTone = "data" | "key" | "lock" | "plain"

type Props = {
  words?: number[] // sixteen words, shown as eight hex digits each
  texts?: string[] // or sixteen ready-made labels
  label: string // accessible name
  tone?: CcTone
  tones?: CcTone[] // per cell
  hot?: number[] // cells drawn emphasised
  heat?: number[] // 0 to 1 per cell: shade by amount (used with `texts`)
}

const W = 74, H = 34, GAP = 6, PAD = 2
const SIZE = { w: 4 * W + 3 * GAP + 2 * PAD, h: 4 * H + 3 * GAP + 2 * PAD }

export function CcGrid({ words, texts, label, tone = "data", tones, hot, heat }: Props) {
  const cells = texts ?? words!.map(word)
  return (
    <figure className="cc-grid">
      <svg viewBox={`0 0 ${SIZE.w} ${SIZE.h}`} role="img" aria-label={`${label}: ${cells.join(" ")}`}>
        {cells.map((t, i) => {
          const x = PAD + (i % 4) * (W + GAP), y = PAD + Math.floor(i / 4) * (H + GAP)
          const cls = ["cc-cell", `cc-${tones?.[i] ?? tone}`, hot?.includes(i) && "is-hot", heat && "is-heat", heat && heat[i] === 0 && "is-zero"].filter(Boolean).join(" ")
          return (
            <g key={i} className={cls} transform={`translate(${x} ${y})`} style={heat ? ({ "--h": heat[i] } as React.CSSProperties) : undefined}>
              <rect width={W} height={H} rx={6} />
              <text x={W / 2} y={H / 2} dominantBaseline="central" textAnchor="middle">{t}</text>
            </g>
          )
        })}
      </svg>
    </figure>
  )
}

/** Tones of the starting state: constants plain, key amber, counter and nonce blue. */
export const START_TONES: CcTone[] = ["plain", "plain", "plain", "plain", ...Array<CcTone>(8).fill("key"), ...Array<CcTone>(4).fill("data")]
