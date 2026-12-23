"use client"
// Level 4: turn settings off and see which attack gets in. Results come from the matrix tests in examples/auth-e2e.
import { useId, useState } from "react"
import { ATTACKS, SWITCHES, attackWorks } from "@/lib/authbuild"
import "./authbuild.css"

export function BreakLab() {
  const uid = useId()
  const [off, setOff] = useState<string[]>([])
  const toggle = (id: string) => setOff((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const working = ATTACKS.filter((a) => attackWorks(off, a.id))
  return (
    <section className="ab-panel u-panel" aria-labelledby={`${uid}-h`}>
      <fieldset className="ab-opts">
        <legend id={`${uid}-h`}>Settings you turn off</legend>
        {SWITCHES.map((s) => (
          <div key={s.id}>
            <label className="u-toggle"><input type="checkbox" checked={off.includes(s.id)} onChange={() => toggle(s.id)} /> {s.label}: off</label>
            <p className="u-cap">Better Auth: <span className="ab-code">{s.ts}</span><br />FastAPI: <span className="ab-code">{s.py}</span></p>
          </div>
        ))}
      </fieldset>
      <p className="u-verdict" role="status">
        {working.length === 0 ? "Every setting is on: none of the five attacks works." : `${working.length === 1 ? "One attack works" : `${working.length} attacks work`}: ${working.map((a) => a.test).join(", ")}.`}
      </p>
      <div className="ab-scroll">
        <table className="ab-tbl">
          <caption>The five attacks, with the settings you chose</caption>
          <thead><tr><th scope="col">Attack</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {ATTACKS.map((a) => {
              const w = attackWorks(off, a.id)
              return <tr key={a.id}><td>{a.name}</td><td className={w ? "is-in" : undefined}>{w ? "It works" : "Stopped"}</td></tr>
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="u-link" onClick={() => setOff([])} disabled={off.length === 0}>Turn everything back on</button>
    </section>
  )
}
