"use client"
// Level 2: pick who asks, and watch where the loop stops.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { SCENARIOS, run } from "@/lib/drmintro"
import { LoopFigure, ORDER, loopState } from "./loop"
import "./drmintro.css"

export function LoopLab() {
  const uid = useId()
  const [id, setId] = useState("ok")
  const s = SCENARIOS.find((x) => x.id === id)!
  const r = run(s)
  const bad = r.steps.find((x) => !x.ok)
  const state = bad ? loopState(null, bad.stage) : { done: ORDER, current: null, failed: null }
  return (
    <section className="u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Who asks for the license</p>
      <fieldset className="di-opts">
        <legend>Who asks, and from where</legend>
        {SCENARIOS.map((x) => (
          <label key={x.id} className="u-toggle"><input type="radio" name={`${uid}-s`} checked={id === x.id} onChange={() => setId(x.id)} /> {x.name}</label>
        ))}
      </fieldset>
      <p className="u-cap">{s.blurb}</p>
      <LoopFigure state={state} label={bad ? `The loop stops at the step ${bad.stage}` : "The loop runs to the end and the film plays"} />
      <ol className="di-steps">
        {r.steps.map((x, i) => <li key={i} className={x.ok ? "" : "is-bad"}>{x.text}</li>)}
      </ol>
      <p className="u-verdict di-verdict di-res" role="status">
        {bad ? <XCircle size={20} weight="fill" aria-hidden /> : <CheckCircle size={20} weight="fill" aria-hidden />}
        <span>{bad ? `Refused at the ${bad.stage === "check" ? "license server" : "CDM"}. Nothing is shown.` : "The film plays."}</span>
      </p>
    </section>
  )
}
