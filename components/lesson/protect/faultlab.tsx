"use client"
// Level 4 lab: break the pipeline in one place and read which step notices first.
import { useState } from "react"
import * as P from "@/lib/protect"
import "./protect.css"

const FLIP = P.flipDemo()
const REUSE = P.reuseDemo(64)

export function FaultLab() {
  const [id, setId] = useState("none")
  const [scheme, setScheme] = useState<P.Scheme>("cenc")
  const fault = P.FAULTS.find((f) => f.id === id)!
  const steps = P.runFault(fault, scheme)
  const bad = steps.find((s) => !s.ok)
  return (
    <section className="u-panel pv-demo" aria-labelledby="pv-fault-h">
      <p className="pv-h" id="pv-fault-h">Break the pipeline in one place</p>
      <div className="pv-ctl">
        <label className="pv-field">What goes wrong
          <select className="pv-sel" value={id} onChange={(e) => setId(e.target.value)}>
            {P.FAULTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>Encryption scheme</legend>
          {(["cenc", "cbcs"] as const).map((s) => (
            <label key={s} className="pv-radio"><input type="radio" name="pv-fault-scheme" checked={scheme === s} onChange={() => setScheme(s)} /> {s}</label>
          ))}
        </fieldset>
      </div>
      <ol className="pv-log" aria-live="polite" aria-label="The player's steps">
        {steps.map((s) => <li key={s.name} className={s.ok ? undefined : "is-bad"}><code>{s.name}: {s.ok ? "ok" : "failed"}</code><span>{s.text}</span></li>)}
      </ol>
      <p className="u-verdict" role="status">{bad ? `Stopped at "${bad.name}". ${bad.name === "decrypt and decode" ? "The license was fine and the key looked usable, and still the picture is noise: nothing in a license says the key is the right one." : "The first step that fails is the one that notices: nothing after it runs."}` : "Every step passed: the picture plays."}</p>
      <p className="u-cap">Two more breaks do not stop anything. Flip one bit of a locked segment: {FLIP.changedBits} bit of the clear video changes and no step complains (counter mode has no integrity check). Give two samples the same IV: the XOR of their locked bytes equals the XOR of their clear bytes in all {REUSE} of 64 positions checked, with no key needed.</p>
    </section>
  )
}
