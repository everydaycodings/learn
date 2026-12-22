"use client"
// Level 4 break-it lab: session fixation, with and without a new id at login. The run is lib/session.ts fixationRun.
import { useId, useState } from "react"
import { NAME, fixationRun, short } from "@/lib/session"
import "./session.css"

export function FixationLab() {
  const uid = useId()
  const [rotate, setRotate] = useState(false)
  const r = fixationRun(rotate)
  const alice = rotate ? r.final : r.planted
  return (
    <section className="ss-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Session fixation, with and without a new id at login</p>
      <label className="u-toggle"><input type="checkbox" checked={rotate} onChange={(e) => setRotate(e.target.checked)} /> The server gives Alice a new id at login (and destroys the old one)</label>
      <ol className="ss-steps">
        {r.steps.map((s, i) => (
          <li key={i}><span className="ss-who">{s.who === "attacker" ? "Attacker" : s.who === "alice" ? "Alice" : "Server"}</span><span>{s.text}</span></li>
        ))}
      </ol>
      <div className="ss-ends">
        <div className="ss-end"><h4>Attacker holds</h4><p><span className="ss-chip ss-chip--id mono">{NAME}={short(r.planted)}</span></p></div>
        <div className="ss-end"><h4>Alice holds after login</h4><p><span className="ss-chip ss-chip--id mono">{NAME}={short(alice)}</span></p></div>
      </div>
      <p className="u-verdict" role="status">{r.attackerIn ? "The attacker is logged in as alice, and never needed her password." : "The attacker's id is dead. The only id that works belongs to Alice."}</p>
    </section>
  )
}
