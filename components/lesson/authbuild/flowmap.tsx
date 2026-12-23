"use client"
// Level 1: pick a request and see which layers it passes, what it writes and which cookie it sets.
import { useId, useState } from "react"
import { LAYERS, ROUTES, type Layer } from "@/lib/authbuild"
import "./authbuild.css"

const ORDER: Layer[] = ["origin", "limit", "library", "guard"]

export function FlowMap() {
  const uid = useId()
  const [id, setId] = useState("sign-in")
  const r = ROUTES.find((x) => x.id === id)!
  const passes = ORDER.filter((l) => r.layers.includes(l))
  return (
    <section className="ab-panel u-panel" aria-labelledby={`${uid}-h`}>
      <fieldset className="ab-opts">
        <legend id={`${uid}-h`}>Pick a request</legend>
        <div className="ab-route-list">
          {ROUTES.map((x) => (
            <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.label}</button>
          ))}
        </div>
      </fieldset>
      <div className="ab-two">
        <p className="u-cap">Better Auth<br /><span className="ab-code">{r.ts}</span></p>
        <p className="u-cap">FastAPI<br /><span className="ab-code">{r.py}</span></p>
      </div>
      <ol className="ab-lane" aria-label="The four layers, in order">
        {ORDER.map((l, i) => (
          <li key={l} className={`ab-layer${r.layers.includes(l) ? " is-on" : ""}`}>
            <b>{i + 1}. {LAYERS[l].split(":")[0]}</b>
            <span>{LAYERS[l].split(": ")[1]}</span>
            <span className="ab-mark">{r.layers.includes(l) ? "passes through" : "not on this route"}</span>
          </li>
        ))}
      </ol>
      <p className="u-verdict" role="status">
        {r.label}: {passes.length === 1 ? "one layer" : `${passes.length} layers`} ({passes.map((l) => LAYERS[l].split(":")[0].toLowerCase()).join(", ")}). It writes {r.writes}. Cookie: {r.cookie}.
      </p>
    </section>
  )
}
