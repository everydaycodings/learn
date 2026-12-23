"use client"
// Level 1 figure: step through one playback with Back and Next, and see what each call or event carries.
import { useState } from "react"
import { FLOW } from "@/lib/emeapi"
import { Ladder, Payload } from "./ladder"
import { PAYLOAD } from "./data"
import "./ea.css"

export function Walk() {
  const [i, setI] = useState(0)
  const s = FLOW[i]
  const p = PAYLOAD[s.id]
  return (
    <section className="u-panel ea-demo" aria-labelledby="ea-walk-h">
      <p className="ea-h" id="ea-walk-h">One playback, step {i + 1} of {FLOW.length}</p>
      <div className="ea-btnrow">
        <button type="button" className="u-btn-quiet" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0}>Back</button>
        <button type="button" className="u-btn" onClick={() => setI((x) => Math.min(FLOW.length - 1, x + 1))} disabled={i === FLOW.length - 1}>Next call</button>
        <button type="button" className="u-btn-quiet" onClick={() => setI(0)}>Start again</button>
      </div>
      <div className="ea-grid2">
        <Ladder at={i} compact />
        <div className="ea-fig">
          <p className="u-why" role="status">Now: {s.call}. It gives: {s.gives}.</p>
          <Payload title={p.title} body={p.body} />
        </div>
      </div>
    </section>
  )
}
