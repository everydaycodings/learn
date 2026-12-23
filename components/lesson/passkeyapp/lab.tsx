"use client"
// Level 4 lab: pick one attack on Alice's sign-in, then switch the server's checks off one by one. Every line comes from signIn() in lib/passkeyapp.ts.
import { useId, useState } from "react"
import { CHECK_NAMES, SCENARIOS } from "@/lib/passkeyapp"
import { Lines } from "./lines"
import "./px.css"

export function BreakLab() {
  const uid = useId()
  const [pick, setPick] = useState(1)
  const [off, setOff] = useState<string[]>([])
  const sc = SCENARIOS[pick]
  const r = sc.run(off)
  const attack = sc.id !== "none"
  const toggle = (n: string) => setOff((o) => (o.includes(n) ? o.filter((x) => x !== n) : [...o, n]))
  const through = r.verdict.startsWith("accepted")
  return (
    <section className="px-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Attacks on a passkey sign-in against a server whose checks can be switched off</p>
      <div className="u-field">
        <label htmlFor={`${uid}-pick`}>The sign-in</label>
        <select id={`${uid}-pick`} value={pick} onChange={(e) => setPick(+e.target.value)}>
          {SCENARIOS.map((s, i) => <option key={s.id} value={i}>{s.label}</option>)}
        </select>
      </div>
      <p className="px-note">{sc.what}</p>
      <fieldset className="px-opts">
        <legend>Checks the server runs (untick to switch one off)</legend>
        <div className="px-checks">
          {CHECK_NAMES.map((n) => (
            <label key={n} className="u-toggle"><input type="checkbox" checked={!off.includes(n)} onChange={() => toggle(n)} /> {n}</label>
          ))}
        </div>
      </fieldset>
      <button type="button" className="u-btn u-btn-quiet" onClick={() => setOff([])} disabled={!off.length}>Turn every check on</button>
      <p className="u-verdict" role="status">
        {through && attack && sc.id !== "counter" ? `The server says: ${r.verdict}. With ${off.length ? off.join(", ") + " off" : "every check on"}, this attack gets through.` : `The server says: ${r.verdict}.`}
        {sc.id === "counter" && through ? " The sign-in works, and the flag tells us to look." : ""}
      </p>
      <Lines lines={r.lines} label="What the server checked" />
    </section>
  )
}
