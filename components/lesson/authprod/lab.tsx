"use client"
// Level 4: misconfigure production one way at a time and see the attack that now works. Each row names the real test.
import { useId, useState } from "react"
import { LAB, labWorking } from "@/lib/authprod"
import "./ad.css"

export function BreakLab() {
  const uid = useId()
  const [on, setOn] = useState<string[]>([])
  const toggle = (id: string) => setOn((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const working = labWorking(on)
  return (
    <section className="ad-panel u-panel" aria-labelledby={`${uid}-h`}>
      <fieldset className="ad-opts">
        <legend id={`${uid}-h`}>Mistakes you make in production</legend>
        {LAB.map((l) => <label key={l.id} className="u-toggle"><input type="checkbox" checked={on.includes(l.id)} onChange={() => toggle(l.id)} /> {l.label}</label>)}
      </fieldset>
      <p className="u-verdict" role="status">
        {working.length === 0 ? "Production is configured safely: none of the four attacks works." : `${working.length === 1 ? "One attack works" : `${working.length} attacks work`}: ${working.map((l) => l.attack.split(" ").slice(0, 3).join(" ")).join("; ")}.`}
      </p>
      <div className="ad-scroll">
        <table className="ad-tbl">
          <caption>The attack for each mistake, and what the test saw</caption>
          <thead><tr><th scope="col">Attack</th><th scope="col">Result</th><th scope="col">The fix</th></tr></thead>
          <tbody>
            {LAB.map((l) => {
              const w = on.includes(l.id)
              return <tr key={l.id}><td>{l.attack}<br /><span className="u-cap">Test: {l.test}</span></td><td className={w ? "is-in" : undefined}>{w ? "It works. " : "Stopped. "}{w ? l.open() : l.shut()}</td><td>{l.fix}</td></tr>
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="u-link" onClick={() => setOn([])} disabled={on.length === 0}>Fix everything</button>
    </section>
  )
}
