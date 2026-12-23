"use client"
// Two tabs send the same cookie a moment apart. With no grace the second looks like a thief. Verdicts come from race() in lib/remember.ts.
import { useId, useState } from "react"
import { GRACE, race, short, type Result } from "@/lib/remember"
import "./rm.css"

const WORDS: Record<string, string> = {
  ok: "logged in, and given a new cookie",
  race: "logged in, no new cookie: the validator replaced a moment ago is forgiven",
  theft: "refused as theft, and the device's row is deleted",
}
const line = (r: Result) => `${WORDS[r.why]}${r.cookie ? ` (${short(r.cookie.split(":")[1])})` : ""}`

export function RaceLab() {
  const uid = useId()
  const [gap, setGap] = useState(2)
  const [forgive, setForgive] = useState(true)
  const [a, b] = race(gap, forgive ? GRACE : 0)
  return (
    <section className="rm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Two tabs, one cookie</p>
      <div className="rm-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-g`}>Second request comes {gap} {gap === 1 ? "second" : "seconds"} after the first</label>
          <input id={`${uid}-g`} type="range" className="u-range" min={0} max={60} step={1} value={gap} onChange={(e) => setGap(+e.target.value)} />
        </div>
        <label className="u-toggle"><input type="checkbox" checked={forgive} onChange={(e) => setForgive(e.target.checked)} /> Forgive the old validator for {GRACE} seconds</label>
      </div>
      <p className="rm-box"><b>Request 1: the page and its image both carry the same old cookie</b><span>{line(a)}</span></p>
      <p className="rm-box"><b>Request 2, {gap} s later, the same old cookie</b><span>{line(b)}</span></p>
      <p className="u-verdict" role="status">
        {b.why === "race" ? "Alice is not locked out. A thief inside the same window would get in too, once, for one session and no new cookie."
          : b.why === "theft" ? (forgive ? `Past ${GRACE} seconds the old cookie is treated as a copy. ` : "With no grace, ordinary double requests look like theft. ") + "Alice has to type her password."
          : "Accepted."}
      </p>
    </section>
  )
}
