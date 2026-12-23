"use client"
// Level 4: pick an attack, switch off one check, see who stops it (or that nobody does). The table shows every pair.
import { useId, useState } from "react"
import { data } from "./data"
import "./licfetch.css"

const WHO: Record<string, string> = { proxy: "the site's backend", server: "the license server", cdm: "the CDM" }
type Parsed = { plays: boolean; stage: string; reason: string }
const parse = (cell: string): Parsed => { const [p, stage, reason] = cell.split("|"); return { plays: p === "plays", stage, reason } }
const cell = (s: string, off: string) => parse(data.matrix[s as keyof typeof data.matrix][off as "none"])

export function BreakLab() {
  const uid = useId()
  const [scenario, setScenario] = useState<string>(data.scenarios[0].id)
  const [off, setOff] = useState("none")
  const sc = data.scenarios.find((s) => s.id === scenario)!
  const r = cell(scenario, off)
  const base = cell(scenario, "none")
  const offLabel = off === "none" ? null : data.checks.find((c) => c.id === off)!
  const was = `With every check on it was refused by ${WHO[base.stage]}: "${base.reason}".`
  const verdict = r.plays
    ? `The attack works: the device plays "${r.reason}". ${offLabel ? `With "${offLabel.label}" switched off, no other check catches it. ${was}` : ""}`
    : r.reason === base.reason
      ? `Refused by ${WHO[r.stage]}: "${r.reason}".${offLabel ? ` Switching off "${offLabel.label}" changes nothing here, because a different check stops this attack.` : ""}`
      : `Refused by ${WHO[r.stage]}: "${r.reason}". ${was} Switching off "${offLabel!.label}" only moved the refusal to the next check in line.`
  return (
    <section className="lf-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>An attack and a check switched off</p>
      <div className="lf-labgrid">
        <div className="u-field">
          <label htmlFor={`${uid}-s`}>The attack</label>
          <select id={`${uid}-s`} value={scenario} onChange={(e) => setScenario(e.target.value)}>
            {data.scenarios.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-o`}>The check switched off</label>
          <select id={`${uid}-o`} value={off} onChange={(e) => setOff(e.target.value)}>
            <option value="none">None, every check on</option>
            {data.checks.map((c) => <option key={c.id} value={c.id}>{c.where}: {c.label}</option>)}
          </select>
        </div>
      </div>
      <p className="lf-what">{sc.what}</p>
      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
      <table className="lf-table">
        <caption className="u-cap">What happens to each attack when one check is switched off. Gets through: the film plays. Caught later: a later check still refuses it. A dash: refused as before.</caption>
        <thead>
          <tr><th scope="col">Attack</th>{data.checks.map((c) => <th key={c.id} scope="col">{c.id}</th>)}</tr>
        </thead>
        <tbody>
          {data.scenarios.map((s) => (
            <tr key={s.id}>
              <th scope="row">{s.label}</th>
              {data.checks.map((c) => <td key={c.id}>{cell(s.id, c.id).plays ? <b>gets through</b> : cell(s.id, c.id).reason !== cell(s.id, "none").reason ? <span>caught later</span> : <span aria-label="refused as before">-</span>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
