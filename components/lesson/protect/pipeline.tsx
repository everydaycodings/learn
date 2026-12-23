"use client"
// Level 1: click a job and see what goes in, what comes out, and which earlier lesson covers it.
import { useState } from "react"
import { STAGES } from "./data"
import "./protect.css"

export function PipelineFigure() {
  const [at, setAt] = useState(0)
  const s = STAGES[at]
  return (
    <section className="u-panel pv-fig" aria-labelledby="pv-pipe-h">
      <p className="pv-h" id="pv-pipe-h">Six jobs between a test pattern and a picture</p>
      <ol className="pv-stages" aria-label="The jobs, in order">
        {STAGES.map((x, i) => (
          <li key={x.id}>
            <button type="button" className="pv-stage" aria-pressed={i === at} onClick={() => setAt(i)}><b>{x.name}</b></button>
          </li>
        ))}
      </ol>
      <div className="pv-panel" aria-live="polite">
        <p><b>{s.name}:</b> {s.short}.</p>
        <p><span className="pv-l">Takes in</span> {s.takes}</p>
        <p><span className="pv-l">Makes</span> {s.makes}</p>
        <p className="u-cap">Covered in <a className="u-link" href={s.href}>{s.lesson}</a>.</p>
      </div>
    </section>
  )
}
