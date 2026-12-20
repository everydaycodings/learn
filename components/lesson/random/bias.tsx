"use client"
// Level 2 figure: take a random byte mod m. Some answers get more bytes than others. Throwing away the leftover bytes fixes it.
import { useState } from "react"
import { byteCounts, rejectLimit } from "@/lib/random"
import "./rnd.css"

const MODS = [6, 10]

export function BiasFigure() {
  const [m, setM] = useState(6)
  const [reject, setReject] = useState(false)
  const limit = rejectLimit(m)
  const counts = reject ? new Array<number>(m).fill(limit / m) : byteCounts(m)
  const top = Math.max(...counts)
  const uneven = new Set(counts).size > 1
  const hi = Math.max(...counts), lo = Math.min(...counts)
  const faces = (v: number) => counts.map((c, i) => (c === v ? i : -1)).filter((i) => i >= 0)
  const show = (i: number) => (m === 6 ? i + 1 : i) // a die shows 1 to 6, a digit shows 0 to 9
  return (
    <section className="rnd-fig u-panel" aria-label="Modulo bias">
      <div className="rnd-row">
        <fieldset className="rnd-ctl">
          <legend>Make an answer from a byte by taking the remainder when dividing by</legend>
          {MODS.map((x) => <button key={x} type="button" className="u-btn-quiet" aria-pressed={x === m} onClick={() => setM(x)}>{x} {x === 6 ? "(a die)" : "(a digit)"}</button>)}
        </fieldset>
        <label className="u-toggle"><input type="checkbox" checked={reject} onChange={(e) => setReject(e.target.checked)} /> Throw away bytes of {limit} or more</label>
      </div>
      <div className="rnd-grid" role="img" aria-label={`The 256 byte values in order. ${reject ? `${256 - limit} bytes at the end are thrown away.` : "All are used."}`}>
        {Array.from({ length: 256 }, (_, b) => <i key={b} className={b < limit ? "" : reject ? "is-out" : "is-extra"} aria-hidden />)}
      </div>
      <p className="u-cap">Each small square is one byte value, 0 at the top left to 255 at the bottom right. {reject ? "Dashed squares are thrown away." : "Bright squares are the last bytes, which fall short of a whole round and give their answers one extra byte."}</p>
      <ul className="rnd-bars" aria-label="Bytes per answer">
        {counts.map((c, i) => (
          <li key={i}><span>answer {show(i)}</span><span className="rnd-bar"><span style={{ width: `${(c / top) * 100}%` }} /></span><b>{c}</b></li>
        ))}
      </ul>
      <p className="u-verdict" role="status" aria-live="polite">
        {uneven
          ? `Answers ${faces(hi).map(show).join(", ")} get ${hi} bytes each and answers ${faces(lo).map(show).join(", ")} get ${lo}. The first group is ${((hi / lo - 1) * 100).toFixed(1)} percent likelier. That is modulo bias.`
          : `Every answer gets ${hi} bytes, so every answer is equally likely. The price: a byte is thrown away ${256 - limit} times in 256 and the program draws again.`}
      </p>
    </section>
  )
}
