"use client"
// Small drawings shared by the figures: a strip of segment cells, the columns of choices, and the bits of a frame.
import { FRAME_BITS, ID_BITS, frameBits } from "@/lib/fwmark"
import "./fw.css"

/** A row of cells, one per segment, each with its letter: A, B, or ? for a segment that is missing or unreadable. */
export function Strip({ s, label, mark }: { s: string; label: string; mark?: number[] }) {
  return (
    <div role="img" aria-label={label}>
      <ul className="fw-strip" aria-hidden>
        {[...s].map((c, i) => (
          <li key={i} className={`fw-cell ${c === "A" ? "is-a" : c === "B" ? "is-b" : "is-q"}${mark?.includes(i) ? " is-hl" : ""}`}>{c}</li>
        ))}
      </ul>
    </div>
  )
}

/** The 32 bits of a frame in groups of 8: three bytes of ID, then the check. */
export function FrameBits({ id }: { id: number }) {
  const f = frameBits(id)
  const groups = [0, 8, 16, 24].map((a) => f.slice(a, a + 8))
  return (
    <div role="img" aria-label={`Session ${id}: ID bits ${f.slice(0, ID_BITS).join("")}, check bits ${f.slice(ID_BITS).join("")}`}>
      <ul className="fw-bits" aria-hidden>
        {groups.map((g, i) => (
          <li key={i} className="fw-grp" title={i < 3 ? "ID" : "check"}>
            {g.map((b, k) => <span key={k} className={`fw-v is-on ${b ? "is-b" : "is-a"}`}>{b}</span>)}
          </li>
        ))}
      </ul>
      <p className="u-cap">The first {ID_BITS} bits are the session ID, the last {FRAME_BITS - ID_BITS} are its check. {FRAME_BITS} bits in all.</p>
    </div>
  )
}

/** Columns for the first `n` segments: the two variants stacked, the one this session gets filled in, and its bit below. */
export function Columns({ s, reveal, label }: { s: string; reveal: number; label: string }) {
  return (
    <div role="img" aria-label={label}>
      <ul className="fw-cols" aria-hidden>
        {[...s].map((c, i) => {
          const on = i < reveal
          return (
            <li key={i} className="fw-col">
              <span className="fw-n">{i}</span>
              <span className={`fw-v is-a ${on && c === "A" ? "is-on" : "is-off"}`}>A</span>
              <span className={`fw-v is-b ${on && c === "B" ? "is-on" : "is-off"}`}>B</span>
              <span className={`fw-bit ${on ? "" : "is-wait"}`}>{on ? (c === "B" ? 1 : 0) : "."}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
