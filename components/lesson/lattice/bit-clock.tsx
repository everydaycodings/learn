"use client"
// Hide a bit on the clock, add a total error, read it back. Shows the error budget: a quarter turn (24) either way.
import { useId, useState } from "react"
import { BUDGET, HALF, Q, mod } from "@/lib/lattice"
import { Clock } from "./clock"
import "./lattice.css"

export function BitClock() {
  const uid = useId()
  const [bit, setBit] = useState(1)
  const [err, setErr] = useState(3)
  const start = bit * HALF
  const d = mod(start + err)
  const dist = Math.min(d, Q - d)
  const read = dist > BUDGET ? 1 : 0
  const ok = read === bit
  const signed = err > 0 ? `+${err}` : `${err}`

  return (
    <section className="lt-bitclock u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Hide a bit, add errors, read it back</p>
      <div className="lt-bc-ctl">
        <div className="lt-seg" role="group" aria-label="Bit to hide">
          {[0, 1].map((b) => <button key={b} type="button" className="u-btn-quiet" aria-pressed={bit === b} onClick={() => setBit(b)}>Hide a {b}</button>)}
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-e`}>Errors added up: {signed}</label>
          <input id={`${uid}-e`} className="u-range" type="range" min={-48} max={48} value={err} onChange={(e) => setErr(+e.target.value)} aria-valuetext={`${signed} positions`} />
        </div>
      </div>
      <Clock bands hands={[{ at: start, label: "", tone: "ghost" }, { at: d, label: String(d) }]} err={err === 0 ? undefined : [start, start + err]} label={`Clock of 97. The bit ${bit} starts at ${start}, errors of ${signed} move it to ${d}. That is ${dist} from 0, so it reads ${read}.`} />
      <p className="u-verdict" role="status" aria-live="polite">
        {`A ${bit} sits at ${start}. With errors of ${signed} it lands on ${d}, which is ${dist} from 0 (reading 1 needs more than ${BUDGET}). `}
        {ok ? `It reads ${read}: correct.` : `It reads ${read}: wrong. The errors were bigger than the budget of ${BUDGET}.`}
      </p>
    </section>
  )
}
