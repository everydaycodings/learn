"use client"
// The signature figure: step through the redirects and see who holds what. Also used, with the loop, by the hero.
import { useState } from "react"
import { ITEMS, PARTIES, STEPS, holds } from "./data"
import "./oa.css"

export function Parties({ step, all = false }: { step: number; all?: boolean }) {
  const s = STEPS[step]
  return (
    <div className="oa-parties" role="group" aria-label="The four parties">
      {PARTIES.map((p, i) => {
        const on = all || s.active.includes(i)
        return (
          <div key={p.id} className={`oa-party${on ? " is-on" : ""}`}>
            <b>{p.name}</b>
            <span className="oa-role">{p.role}</span>
            <span className="oa-now">{all ? "\u00a0" : on ? "in this step" : "waiting"}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Message({ step }: { step: number }) {
  const s = STEPS[step]
  return (
    <div className="oa-msg">
      <p className="oa-chan">{s.channel === "front" ? "Front channel: through alice's browser, so alice and anything on her device can see it" : "Back channel: server to server over TLS, never through the browser"}</p>
      <p className="oa-line mono">{s.message}</p>
      {s.reply && <p className="oa-line oa-reply mono">{"reply: " + s.reply}</p>}
    </div>
  )
}

export function Holds({ step }: { step: number }) {
  return (
    <div className="oa-scroll">
      <table className="oa-tbl oa-holds" aria-label={`Who holds what after step ${step + 1}`}>
        <thead>
          <tr>
            <th scope="col">Holds it?</th>
            {PARTIES.map((p) => <th scope="col" key={p.id}>{p.name.replace("example.com ", "")}</th>)}
          </tr>
        </thead>
        <tbody>
          {ITEMS.map((it) => (
            <tr key={it.id}>
              <th scope="row" className="mono">{it.name}</th>
              {PARTIES.map((p, i) => {
                const has = holds(it, i, step)
                return <td key={p.id} className={has ? "oa-yes" : "oa-no"}>{has ? "yes" : "no"}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Sequence() {
  const [step, setStep] = useState(0)
  const s = STEPS[step]
  const last = STEPS.length - 1
  return (
    <section className="oa-fig u-panel" aria-label="Alice lets printshop read her photos, step by step">
      <Parties step={step} />
      <div className="oa-ctl">
        <button type="button" className="u-btn-quiet" onClick={() => setStep(step - 1)} disabled={step === 0}>Previous step</button>
        <span className="oa-count num">Step {step + 1} of {STEPS.length}</span>
        <button type="button" className="u-btn" onClick={() => setStep(step === last ? 0 : step + 1)}>{step === last ? "Start again" : "Next step"}</button>
      </div>
      <div role="status" aria-live="polite" className="oa-live">
        <h4 className="oa-lab">{s.title}</h4>
        <Message step={step} />
        <p className="oa-text">{s.text}</p>
      </div>
      <Holds step={step} />
      <p className="oa-note">{holds(ITEMS[0], 1, step) ? "" : "Look at the first row: printshop never holds alice's password, at any step."}</p>
    </section>
  )
}
