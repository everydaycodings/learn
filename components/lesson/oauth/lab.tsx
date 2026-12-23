"use client"
// Break-it lab: five attacks against printshop's flow, and a switch for each defence. Every outcome comes from running lib/oauth.ts.
import { useState } from "react"
import { ALL, DEFENCE_NAMES, runAttacks, type Defences } from "@/lib/oauth"
import "./oa.css"

const KEYS = Object.keys(DEFENCE_NAMES) as (keyof Defences)[]
const BY: Record<string, string> = { pkce: "PKCE", redirect: "exact redirect match", state: "the state check", once: "single-use code", scopes: "scope check", binding: "redirect binding" }

export function OauthLab() {
  const [def, setDef] = useState<Defences>(ALL)
  const rows = runAttacks(def)
  const lost = rows.filter((r) => r.succeeded).length
  return (
    <div className="oa-lab-panel u-panel">
      <fieldset className="oa-opts">
        <legend className="oa-lab">Defences printshop and example.com use</legend>
        {KEYS.map((k) => (
          <label className="u-toggle" key={k}>
            <input type="checkbox" checked={def[k]} onChange={(e) => setDef({ ...def, [k]: e.target.checked })} /> {DEFENCE_NAMES[k]}
          </label>
        ))}
        <button type="button" className="u-btn-quiet" onClick={() => setDef(ALL)}>Turn everything back on</button>
      </fieldset>
      <div className="oa-scroll">
        <table className="oa-tbl" aria-label="The five attacks and what happened">
          <thead><tr><th scope="col">Attack</th><th scope="col">Result</th><th scope="col">Stopped by</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.name}</th>
                <td>{r.succeeded ? <b>The attack worked. </b> : null}{r.result}</td>
                <td>{r.succeeded ? "nothing" : BY[r.by] ?? r.by}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {lost === 0 ? "All five attacks were stopped." : `${lost} of 5 attacks worked. ${lost === 1 ? "That is" : "Those are"}: ${rows.filter((r) => r.succeeded).map((r) => r.name.toLowerCase()).join("; ")}.`}
      </p>
    </div>
  )
}
