"use client"
// The four AES predictions: each builds a generic <Predict> from the real round-1 numbers of the standard's example.
import type { ReactNode } from "react"
import { EXAMPLE, SBOX, SHIFT_FROM, parseBlock, trace, xtime } from "@/lib/aes"
import { Predict } from "../predict"
import { StateGrid } from "../state-grid"
import "./predictions.css"

type Op = "sub-bytes" | "shift-rows" | "mix-columns" | "add-round-key"

const TRACE = trace(parseBlock(EXAMPLE.plaintext)!, parseBlock(EXAMPLE.key)!)
const step = (op: Op) => TRACE.find((s) => s.op === op && s.round === 1)!
const hx = (b: number) => b.toString(16).padStart(2, "0")
const bin = (b: number) => b.toString(2).padStart(8, "0")
const mul3 = (b: number) => xtime(b) ^ b
const byte = (b: number) => ({ label: hx(b), value: hx(b), mono: true })

/** ShiftRows: click where the outlined byte lands. Before is real round-1 data; After is empty until revealed. */
function ShiftGrid({ guess, revealed, answer }: { guess: string | null; revealed: boolean; answer: (v: string) => void }) {
  const { before, state } = step("shift-rows")
  const from = 5 // row 1, column 1: byte 53
  const to = SHIFT_FROM.indexOf(from)
  return (
    <div className="pd-shift">
      <div className="pd-g">
        <span className="u-cap">Before</span>
        <StateGrid bytes={before} label="State before ShiftRows" highlight={[from]} ring={from} />
      </div>
      <span className="pd-arrow" aria-hidden>→</span>
      <div className="pd-g">
        <span className="u-cap">{revealed ? "After" : "After: click where the outlined byte lands"}</span>
        {revealed ? (
          <StateGrid bytes={state} label="State after ShiftRows" moveFrom={SHIFT_FROM} highlight={[to]} ring={to} animKey="shown" />
        ) : (
          <div className="pd-guess" role="group" aria-label="After ShiftRows: choose where the byte lands">
            {Array.from({ length: 16 }, (_, k) => {
              const idx = Math.floor(k / 4) + 4 * (k % 4) // render row by row; index is column-major
              const r = idx % 4, c = Math.floor(idx / 4)
              return (
                <button
                  key={idx}
                  type="button"
                  className={`pd-cell${guess === String(idx) ? " is-picked" : ""}`}
                  aria-label={`Row ${r}, column ${c}`}
                  aria-pressed={guess === String(idx)}
                  onClick={() => answer(String(idx))}
                />
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export function AesPredict({ op, children }: { op: Op; children: ReactNode }) {
  if (op === "shift-rows") {
    return (
      <Predict
        answer={String(SHIFT_FROM.indexOf(5))}
        hint="Row 1 slides left by one. Which column does that put the outlined byte in?"
        why="Row 1 slides left by one place, so the byte from column 1 lands in column 0. The byte 53 travelled one cell, and row 0 would not have moved at all."
        pick={(s) => <ShiftGrid {...s} />}
      >
        {children}
      </Predict>
    )
  }
  if (op === "sub-bytes") {
    const v = step(op).before[0], out = SBOX[v]
    return (
      <Predict
        answer={hx(out)}
        choices={[v, 0x7c, out, 0xff].map(byte)}
        hint="Nothing is computed from the byte itself here. It is looked up."
        why={`The byte splits into a row (high digit) and a column (low digit) of a fixed 16×16 table. ${hx(v)} is row ${v >> 4}, column ${v & 15}, and that cell holds ${hx(out)}. The table is fixed, so every ${hx(v)} in the grid becomes ${hx(out)}.`}
        reveal={
          <div>
            <p className="pd-calc mono">{hx(v)} → row {v >> 4}, column {v & 15} → <b>{hx(out)}</b></p>
            <ol className="pd-row mono" aria-label={`S-box row ${v >> 4}`}>
              {SBOX.slice((v >> 4) * 16, (v >> 4) * 16 + 16).map((b, c) => <li key={c} className={c === (v & 15) ? "is-hot" : undefined}>{hx(b)}</li>)}
            </ol>
          </div>
        }
      >
        {children}
      </Predict>
    )
  }
  if (op === "mix-columns") {
    const [a0, a1, a2, a3] = step(op).before.slice(0, 4)
    const out = xtime(a0) ^ mul3(a1) ^ a2 ^ a3
    return (
      <Predict
        answer={hx(out)}
        // wrong answers are real mistakes: no multiplying, adding instead of XOR, and a 3× done as ordinary arithmetic
        choices={[a0 ^ a1 ^ a2 ^ a3, out, (xtime(a0) + mul3(a1) + a2 + a3) & 0xff, xtime(a0) ^ ((3 * a1) & 0xff) ^ a2 ^ a3].map(byte)}
        hint={`2·${hx(a0)} is ${hx(xtime(a0))}. 3·${hx(a1)} is ${hx(xtime(a1))} ⊕ ${hx(a1)} = ${hx(mul3(a1))}. Now XOR all four values.`}
        why="Each new byte is the XOR of all four bytes of its own column, each first multiplied by 2, 3, 1 or 1. Other columns never take part, which is why ShiftRows has to move bytes between columns first."
        reveal={
          <p className="pd-calc mono" aria-label="Arithmetic for the new top byte of column 0">
            2·{hx(a0)} ⊕ 3·{hx(a1)} ⊕ {hx(a2)} ⊕ {hx(a3)} = {hx(xtime(a0))} ⊕ {hx(mul3(a1))} ⊕ {hx(a2)} ⊕ {hx(a3)} = <b>{hx(out)}</b>
          </p>
        }
      >
        {children}
      </Predict>
    )
  }
  const { before, roundKey } = step(op)
  const s = before[0], k = roundKey![0], out = s ^ k
  return (
    <Predict
      answer={hx(out)}
      choices={[(s + k) & 0xff, out, s & k, s | k].map(byte)}
      hint="XOR compares bit by bit: equal bits give 0, different bits give 1."
      why="XOR is not addition. Each output bit is 1 only where the two input bits differ. Applying the same key again would undo it, which is exactly how decryption removes the key."
      reveal={
        <pre className="pd-xor mono" aria-label={`${hx(s)} XOR ${hx(k)} in binary`}>
{`  ${bin(s)}   ${hx(s)}
⊕ ${bin(k)}   ${hx(k)}
  ${bin(out)}   `}<b>{hx(out)}</b>
        </pre>
      }
    >
      {children}
    </Predict>
  )
}
