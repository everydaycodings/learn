// The Lamport key drawn as eight columns, one per bit of the digest. Each column has two cells: the one for a 0 and the one for a 1.
// Amber = a secret, blue = a public hash. Nothing is shown by colour alone: every state also has words.
import type { Bytes } from "@/lib/hashsig"
import { short } from "@/lib/hashsig"
import "./hashsig.css"

export type CellState = "kept" | "sent" | "known" | "unknown" | "plain"
const WORD: Record<CellState, string> = { kept: "kept", sent: "sent", known: "known", unknown: "unknown", plain: "" }

/** `cells[i][b]` is the value for position i and bit b; `state(i, b)` says how to draw and label it. */
export function Columns({ cells, kind, state, bits, marks, label }: {
  cells: Bytes[][]
  kind: "secret" | "public"
  state?: (i: number, b: number) => CellState
  bits?: number[]
  marks?: (boolean | null)[]
  label: string
}) {
  return (
    <div className="hs-cols" role="group" aria-label={label}>
      {cells.map((pair, i) => (
        <div className="hs-col" key={i}>
          <span className="hs-pos u-cap">bit {i}</span>
          {bits && <span className="hs-bit" aria-label={`value ${bits[i]}`}>{bits[i]}</span>}
          {pair.map((v, b) => {
            const s = state ? state(i, b) : "plain"
            return (
              <span key={b} className={`hs-cell is-${kind} is-${s}`}>
                <small>{b}:</small> <code className="mono">{short(v).slice(0, 4)}</code>
                {s !== "plain" && <em>{WORD[s]}</em>}
              </span>
            )
          })}
          {marks && <span className={`hs-mark${marks[i] === null ? "" : marks[i] ? " is-ok" : " is-bad"}`}>{marks[i] === null ? "" : marks[i] ? "✓ match" : "✗ no match"}</span>}
        </div>
      ))}
    </div>
  )
}
