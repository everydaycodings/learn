"use client"
// Level 2: one quarter-round, one operation at a time, on the numbers from RFC 8439 section 2.1.1.
import { useState } from "react"
import { ArrowCounterClockwise, CaretLeft, CaretRight } from "@phosphor-icons/react"
import { QR_OPS, RFC, quarterRoundSteps, word } from "@/lib/chacha"
import "./cc.css"

const STEPS = quarterRoundSteps(...RFC.qr)
const NAMES = ["a", "b", "c", "d"] as const
const IDX = { a: 0, b: 1, c: 2, d: 3 } as const
// For operation i (1 to 12): what kind it is, and which word it reads besides its own.
const kind = (i: number) => (i % 3 === 1 ? "add" : i % 3 === 2 ? "xor" : "rotate")
const SOURCE: Record<number, "a" | "b" | "c" | "d"> = { 1: "b", 2: "a", 4: "d", 5: "c", 7: "b", 8: "a", 10: "d", 11: "c" }
const bits = (w: number) => Array.from({ length: 32 }, (_, i) => (w >>> (31 - i)) & 1)

function Row({ label, w }: { label: string; w: number }) {
  return (
    <div className="cc-box">
      <p className="u-cap">{label} <span className="cc-mono cc-num">{word(w)}</span></p>
      <ol className="cc-bits" aria-label={`${label}: ${bits(w).join("")}`}>{bits(w).map((b, i) => <li key={i} aria-hidden className={`${b ? "is-on" : ""}${i % 8 === 0 && i ? " gap" : ""}`}>{b}</li>)}</ol>
    </div>
  )
}

export function QuarterRound() {
  const [i, setI] = useState(0)
  const now = STEPS[i], before = STEPS[Math.max(0, i - 1)]
  const op = i ? QR_OPS[i - 1] : null
  const t: 0 | 1 | 2 | 3 = op ? IDX[op.target] : 0
  const hi = op ? t : -1
  const k = i ? kind(i) : null
  const src = SOURCE[i]
  const sentence = !op ? "Start: four words, called a, b, c and d."
    : k === "add" ? `${op.text}: add the two words, and drop anything past 32 bits.`
    : k === "xor" ? `${op.text}: XOR the two words, bit by bit.`
    : `${op.text}: rotate the bits left, and the ones that fall off come back on the right.`

  return (
    <section className="cc-fig u-panel" aria-label="One quarter-round, step by step">
      <div className="cc-qr-words" role="group" aria-label="The four words">
        {NAMES.map((n, j) => (
          <div key={n} className={`cc-qr-word${hi === j ? " is-on" : ""}`}>
            <b>{n}{hi === j ? " (changed)" : ""}</b>
            <span className="cc-mono cc-num">{word(now[j])}</span>
          </div>
        ))}
      </div>
      <p className="cc-op" role="status" aria-live="polite">{i === 0 ? "Before the first operation" : `Operation ${i} of 12`}. {sentence}</p>
      {op && (
        <div className="cc-fig">
          <Row label={`${op.target} before`} w={before[t]} />
          {src && <Row label={`${src}${k === "add" ? ", added" : ", XORed in"}`} w={before[IDX[src]]} />}
          <Row label={`${op.target} after`} w={now[t]} />
        </div>
      )}
      <div className="cc-step-nav">
        <button type="button" className="u-icon" onClick={() => setI(i - 1)} disabled={i === 0} aria-label="Previous operation"><CaretLeft size={18} /></button>
        <button type="button" className="u-icon" onClick={() => setI(i + 1)} disabled={i === 12} aria-label="Next operation"><CaretRight size={18} /></button>
        <button type="button" className="u-link" onClick={() => setI(0)} disabled={i === 0}><ArrowCounterClockwise size={14} aria-hidden /> Start again</button>
        <span className="u-cap cc-num">{i} / 12</span>
      </div>
      <p className="u-cap">Numbers from RFC 8439 section 2.1.1. After operation 12 the four words are {STEPS[12].map(word).join(", ")}.</p>
    </section>
  )
}
