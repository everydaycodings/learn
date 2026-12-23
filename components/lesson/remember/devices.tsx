"use client"
// The devices page of a remember-me login: list, revoke one, revoke all but this one, change the password. Every row and count comes from Store in lib/remember.ts.
import { useId, useState } from "react"
import { DAY, Store, USER, selectorOf } from "@/lib/remember"
import "./rm.css"

function start() {
  const s = new Store()
  const laptop = s.issue(USER, "laptop", 0), phone = s.issue(USER, "phone", 0)
  s.issue(USER, "tablet", 0)
  s.redeem(phone, 2 * DAY)
  const l = s.redeem(laptop, 5 * DAY).cookie!
  return { s, here: selectorOf(l) }
}

export function DevicesLab() {
  const uid = useId()
  const [{ s, here }, setW] = useState(start)
  const [, bump] = useState(0)
  const [log, setLog] = useState("Alice opened the devices page on her laptop on day 6.")
  const act = (text: string) => { setLog(text); bump((n) => n + 1) }
  const list = s.devices(USER)
  return (
    <section className="rm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Alice&apos;s remembered devices</p>
      <ul className="rm-dev" aria-label="Remembered devices, most recently used first">
        {list.length === 0 && <li><span className="rm-empty">No remembered devices. Every device asks for the password.</span></li>}
        {list.map((d) => (
          <li key={d.selector} className={d.selector === here ? "is-here" : ""}>
            <b>{d.device}{d.selector === here ? " (this device)" : ""}</b>
            <span className="rm-sub">last used day {Math.floor(d.lastUsed / DAY)} · remembered until day {Math.floor(d.expires / DAY)} · label <span className="mono">{d.selector}</span></span>
            <button type="button" className="u-btn-quiet" onClick={() => act(s.revoke(USER, d.selector) ? `Revoked the ${d.device}. Its cookie now finds no row.` : "Nothing to revoke.")} aria-label={`Revoke ${d.device}`}>Revoke</button>
          </li>
        ))}
      </ul>
      <div className="rm-btns">
        <button type="button" className="u-btn" onClick={() => act(`Logged out everywhere else: ${s.revokeAll(USER, here)} removed.`)}>Log out everywhere else</button>
        <button type="button" className="u-btn-quiet" onClick={() => act(`Password changed: ${s.changePassword(USER)} remembered devices ended, this one included. Each device asks for the new password.`)}>Change password</button>
        <button type="button" className="u-btn-quiet" onClick={() => act(s.revoke("mallory", list[0]?.selector) ? "Mallory removed a row." : "Mallory asked to revoke one of Alice's devices: refused. A row can only be revoked by its owner.")}>Try it as Mallory</button>
        <button type="button" className="u-btn-quiet" onClick={() => { setW(start()); setLog("Back to the start.") }}>Reset</button>
      </div>
      <p className="u-verdict" role="status">{log}</p>
      <p className="u-cap">{list.length} remembered {list.length === 1 ? "device" : "devices"}. The page shows a name, a label and times. It never shows a validator or a hash.</p>
    </section>
  )
}
