"use client"
// Expert lab: switch one control off and read the attack it allowed. Each outcome was run on a real SQLite database by lib/__checks__/authplan.check.ts.
import { useId, useState } from "react"
import { CONTROLS } from "@/lib/authplan"
import "./ap.css"

export function BreakItLab() {
  const uid = useId()
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(CONTROLS.map((c) => [c.id, true])))
  const open = CONTROLS.filter((c) => !on[c.id])
  return (
    <section className="ap-lab u-panel" aria-labelledby={`${uid}-h`}>
      <div className="ap-opts">
        <p id={`${uid}-h`} className="u-cap">Switch a control off to remove it from the design.</p>
        {CONTROLS.map((c) => (
          <label key={c.id} className="u-toggle"><input type="checkbox" checked={on[c.id]} onChange={(e) => setOn({ ...on, [c.id]: e.target.checked })} /> {c.name}</label>
        ))}
        <button type="button" className="u-btn-quiet" onClick={() => setOn(Object.fromEntries(CONTROLS.map((c) => [c.id, true])))}>Put every control back</button>
      </div>
      <div className="ap-opts">
        <p className="u-verdict" role="status">{open.length === 0 ? "Every control is on: all five attacks are stopped." : `${open.length} of 5 controls ${open.length === 1 ? "is" : "are"} off, so ${open.length} attack${open.length === 1 ? "" : "s"} now work${open.length === 1 ? "s" : ""}.`}</p>
        <ul className="ap-attacks">
          {CONTROLS.map((c) => (
            <li key={c.id} className={on[c.id] ? "is-blocked" : "is-open"}>
              <b>{on[c.id] ? "Stopped by" : "Gets through, because this is off:"} {c.name}</b>
              <span>The attack: {c.attack}</span>
              <span>{on[c.id] ? c.blocked : c.open}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
