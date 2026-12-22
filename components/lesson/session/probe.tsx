"use client"
// Level 4 lab: five stores that look safe and the one from this lesson, each tried with eight ids. Results come from lib/session.ts.
import { useId, useState } from "react"
import { EXPECT, PROBES, VARIANTS, probeRun } from "@/lib/session"
import "./session.css"

const say = (v: string | null) => (v === null ? "none" : v === "" ? "(empty)" : v)

export function ProbeLab() {
  const uid = useId()
  const [v, setV] = useState("plain")
  const variant = VARIANTS.find((x) => x.id === v)!
  const rows = PROBES.map((p) => ({ p, ...probeRun(v, p.id) }))
  const fooled = rows.filter((r) => r.fooled).length
  return (
    <section className="ss-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Probing session stores for holes</p>
      <div className="u-field">
        <label htmlFor={`${uid}-v`}>Store to probe</label>
        <select id={`${uid}-v`} value={v} onChange={(e) => setV(e.target.value)}>
          {VARIANTS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      <p className="ss-note">{variant.flaw || "Shape check first, both clocks checked on every lookup, rotation keeps created, unknown ids give nobody."}</p>
      <div className="ss-scroll">
        <table className="ss-tbl">
          <caption>Eight tries against this store. Alice logged in at t = 0; the idle limit is 30 minutes and the absolute limit is 8 hours.</caption>
          <thead><tr><th scope="col">Try</th><th scope="col">Should give</th><th scope="col">Gave</th><th scope="col">Verdict</th></tr></thead>
          <tbody>
            {rows.map(({ p, got, fooled: bad }) => (
              <tr key={p.id}>
                <th scope="row">{p.name}</th>
                <td>{say(EXPECT[p.id])}</td>
                <td className={bad ? "is-bad" : ""}>{say(got)}</td>
                <td className={bad ? "is-bad" : ""}>{bad ? "Fooled" : "Held"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="u-verdict" role="status">{fooled === 0 ? "This store held against all eight." : `${fooled} of 8 tries fooled this store.`}</p>
    </section>
  )
}
