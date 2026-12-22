"use client"
// Level 1 figure: switch cookie flags on and off and see which of six attacks still work. All verdicts come from lib/session.ts.
import { useId, useState } from "react"
import { ATTACKS, attackWorks, flagHeader, isSecure, type Flags, type SameSite } from "@/lib/session"
import "./session.css"

const START: Flags = { httpOnly: false, secure: false, host: false, sameSite: "Lax" }

export function FlagLab() {
  const uid = useId()
  const [f, setF] = useState<Flags>(START)
  const res = ATTACKS.map((a) => ({ a, r: attackWorks(f, a.id) }))
  const open = res.filter((x) => x.r.works).length
  const forced = f.host || f.sameSite === "None"
  return (
    <section className="ss-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Cookie flags and six attacks</p>
      <div className="ss-two">
        <div className="ss-lab">
          <fieldset className="ss-opts">
            <legend>Flags on the cookie</legend>
            <label className="u-toggle"><input type="checkbox" checked={f.httpOnly} onChange={(e) => setF({ ...f, httpOnly: e.target.checked })} /> HttpOnly</label>
            <label className="u-toggle"><input type="checkbox" checked={isSecure(f)} disabled={forced} onChange={(e) => setF({ ...f, secure: e.target.checked })} /> Secure</label>
            <label className="u-toggle"><input type="checkbox" checked={f.host} onChange={(e) => setF({ ...f, host: e.target.checked })} /> Name starts with __Host-</label>
          </fieldset>
          <fieldset className="ss-opts">
            <legend>SameSite</legend>
            {(["Strict", "Lax", "None"] as SameSite[]).map((v) => (
              <label key={v} className="u-toggle"><input type="radio" name={`${uid}-ss`} checked={f.sameSite === v} onChange={() => setF({ ...f, sameSite: v })} /> {v}</label>
            ))}
          </fieldset>
          {forced && <p className="ss-note">Secure is switched on for you: the prefix and SameSite=None both require it.</p>}
          <button type="button" className="u-btn-quiet" onClick={() => setF(START)}>Back to the start</button>
        </div>
        <div className="ss-lab">
          <p className="ss-head mono">Set-Cookie: {flagHeader(f)}</p>
          <p className="u-verdict" role="status">{open} of {ATTACKS.length} attacks still work.</p>
          <ul className="ss-list">
            {res.map(({ a, r }) => (
              <li key={a.id} className={r.works ? "is-works" : "is-blocked"}>
                <b>{a.name}</b>
                <span className="ss-how">{a.how}</span>
                <span className="ss-tag">{r.works ? "Still works." : "Blocked."} <span className="ss-why">{r.why}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
