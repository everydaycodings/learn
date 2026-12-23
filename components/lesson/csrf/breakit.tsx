"use client"
// Level 4 lab: four attacks replayed against seven defences. Every cell comes from simulate() in lib/csrf.ts.
import { useId, useState } from "react"
import { ATTACKS, DEFENCES, matrix, simulate, type SameSite } from "@/lib/csrf"
import "./cf.css"

export function BreakLab() {
  const uid = useId()
  const [attr, setAttr] = useState<SameSite>("None")
  const [pick, setPick] = useState(0)
  const m = matrix(attr)
  const through = m.flat().filter((o) => o.through).length
  const d = DEFENCES[pick]
  return (
    <section className="cf-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Four attacks against seven defences</p>
      <fieldset className="cf-opts">
        <legend>SameSite on Alice&apos;s cookies</legend>
        {(["None", "Lax", "Strict"] as SameSite[]).map((v) => (
          <label key={v} className="u-toggle"><input type="radio" name={`${uid}-ss`} checked={attr === v} onChange={() => setAttr(v)} /> {v}</label>
        ))}
      </fieldset>
      <p className="u-verdict" role="status">{through} of {m.flat().length} attacks get through with SameSite={attr}.</p>
      <div className="cf-scroll">
        <table className="cf-tbl cf-matrix">
          <caption>Which attacks get through (X) and which are blocked (-)</caption>
          <thead><tr><th scope="col">Defence</th>{ATTACKS.map((a) => <th key={a.id} scope="col">{a.name}</th>)}</tr></thead>
          <tbody>
            {DEFENCES.map((df, i) => (
              <tr key={df.id}>
                <th scope="row">{df.name}</th>
                {m[i].map((o, j) => <td key={j} className={o.through ? "is-through" : ""}>{o.through ? "X gets through" : "- blocked"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="u-field">
        <label htmlFor={`${uid}-pick`}>Why? Pick a defence</label>
        <select id={`${uid}-pick`} value={pick} onChange={(e) => setPick(+e.target.value)}>
          {DEFENCES.map((x, i) => <option key={x.id} value={i}>{x.name}</option>)}
        </select>
      </div>
      <ul className="cf-list">
        {ATTACKS.map((a) => {
          const o = simulate(a.id, d.id, attr)
          return (
            <li key={a.id} className={o.through ? "is-works" : "is-blocked"}>
              <b>{a.name}</b>
              <span className="cf-how">{a.text}</span>
              <span className="cf-tag">{o.through ? "Gets through." : "Blocked."} <span className="cf-why">{o.why}.</span></span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
