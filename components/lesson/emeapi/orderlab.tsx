"use client"
// Level 2 lab: press the calls on one MediaKeySession in any order and see which are allowed (EME 6.2).
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { callSession, newSession, type Call, type SessionType, type SessionState } from "@/lib/emeapi"
import { LICENSE } from "./data"
import "./ea.css"

const CALLS: Call[] = ["generateRequest", "update", "remove", "close"]
type Entry = { call: Call; ok: boolean; text: string }

export function OrderLab() {
  const uid = useId()
  const [type, setType] = useState<SessionType>("temporary")
  const [session, setSession] = useState<SessionState>(() => newSession("temporary"))
  const [log, setLog] = useState<Entry[]>([])

  const reset = (t: SessionType) => { setType(t); setSession(newSession(t)); setLog([]) }
  const press = (call: Call) => {
    const r = callSession(session, call, LICENSE)
    setSession(r.state)
    const text = r.result.ok ? `resolved${r.result.events.length ? "; then " + r.result.events.join(", ") : ""}` : `rejected: ${r.result.error}`
    setLog((l) => [...l, { call, ok: r.result.ok, text }])
  }
  const last = log[log.length - 1]
  const statuses = Object.entries(session.statuses)
  return (
    <section className="u-panel ea-demo" aria-labelledby={`${uid}-h`}>
      <p className="ea-h" id={`${uid}-h`}>One session, any order</p>
      <div className="ea-ctl">
        <fieldset>
          <legend>Session type</legend>
          {(["temporary", "persistent-license"] as SessionType[]).map((t) => (
            <label key={t} className="u-toggle"><input type="radio" name={`${uid}-t`} checked={type === t} onChange={() => reset(t)} /> {t}</label>
          ))}
        </fieldset>
      </div>
      <div className="ea-btnrow" role="group" aria-label="Calls on the session">
        {CALLS.map((c) => <button key={c} type="button" className="u-btn-quiet" onClick={() => press(c)}>session.{c}()</button>)}
        <button type="button" className="u-btn-quiet" onClick={() => reset(type)}>New session</button>
      </div>
      <ul className="ea-state" aria-label="State of the session">
        <li><span className="ea-tag">requested</span> {session.requested ? "yes" : "no"}</li>
        <li><span className="ea-tag">closed</span> {session.closed ? "yes" : "no"}</li>
        <li><span className="ea-tag">keyStatuses</span> {statuses.length ? statuses.map(([k, s]) => `${k.slice(0, 8)}... is ${s}`).join("; ") : "(empty)"}</li>
      </ul>
      <p className="u-verdict ea-res" role="status">
        {last ? (last.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />) : null}
        <span>{last ? `session.${last.call}() ${last.text}` : "Press a call. update() sends the toy license from the server."}</span>
      </p>
      {log.length > 0 && (
        <ol className="ea-log" aria-label="Calls so far">
          {log.map((l, i) => <li key={i} className={l.ok ? undefined : "is-bad"}><code>{l.call}()</code><span>{l.text}</span></li>)}
        </ol>
      )}
    </section>
  )
}
