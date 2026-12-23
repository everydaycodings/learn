"use client"
// Level 2 figure: pick a state and an event. The diagram, the verdict and what the event must also do all come from lib/authplan.ts.
import { useState } from "react"
import { EVENTS, FRESH, STATES, eventOf, nextState, type State } from "@/lib/authplan"
import "./ap.css"

const X: Record<State, number> = { unverified: 10, active: 175, locked: 340, deleted: 505 }
const REVOKE = { none: "No session is ended.", others: "Ends every session except the one making the change.", all: "Ends every session, including this one." }

export function Diagram({ now, to }: { now: State; to: string }) {
  return (
    <svg className="ap-svg" viewBox="0 0 640 170" role="img" aria-label="Four states. Unverified moves to active by verify_email. Active moves to locked by lock and back by unlock. Delete_account moves unverified, active or locked to deleted.">
      {STATES.map((s) => (
        <g key={s} className={`${now === s ? "is-now" : ""}${to === s && to !== now ? " is-to" : ""}${s === "deleted" ? " is-deleted" : ""}`.trim()}>
          <rect x={X[s]} y={20} width={125} height={46} rx={8} />
          <text x={X[s] + 62.5} y={48} textAnchor="middle">{s}</text>
        </g>
      ))}
      <path d="M135 36 H175 M168 31 L175 36 L168 41" />
      <text className="ap-sub" x={155} y={28} textAnchor="middle">verify</text>
      <path d="M300 33 H340 M333 28 L340 33 L333 38" />
      <text className="ap-sub" x={320} y={25} textAnchor="middle">lock</text>
      <path d="M340 53 H300 M307 48 L300 53 L307 58" />
      <text className="ap-sub" x={320} y={78} textAnchor="middle">unlock</text>
      <path d="M237 66 V130 H567 V72 M562 79 L567 72 L572 79" />
      <text className="ap-sub" x={400} y={148} textAnchor="middle">delete_account, from unverified, active or locked</text>
      <path d="M72 66 V130 H237" />
      <path d="M402 66 V130" />
    </svg>
  )
}

export function LifecycleLab() {
  const [state, setState] = useState<State>("active")
  const [event, setEvent] = useState("change_password")
  const e = eventOf(event)!
  const to = nextState(state, event)
  const ok = to !== "refused"
  return (
    <section className="ap-life u-panel" aria-label="Account lifecycle">
      <Diagram now={state} to={ok ? to : state} />
      <fieldset className="ap-opts">
        <legend>The account is</legend>
        <div className="ap-btns">
          {STATES.map((s) => <button key={s} type="button" className="u-btn-quiet" aria-pressed={s === state} onClick={() => setState(s)}>{s}</button>)}
        </div>
      </fieldset>
      <fieldset className="ap-opts">
        <legend>Then this happens</legend>
        <div className="ap-btns">
          {EVENTS.map((x) => <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={x.id === event} onClick={() => setEvent(x.id)}>{x.label}</button>)}
        </div>
      </fieldset>
      <div role="status" aria-live="polite" className="ap-opts">
        <p className="u-verdict">{ok ? `Allowed. ${state} becomes ${to}.` : `Refused. ${e.label} cannot happen to a ${state} account.`}</p>
        {ok && (
          <ul className="ap-facts">
            <li>{REVOKE[e.revoke]}</li>
            <li>{e.notify ? `Tell alice by writing to her ${e.notify === "old email" ? "old email address" : "email address"}.` : "No notice is sent."}</li>
            <li>{e.reauth ? `Needs a login from the last ${FRESH} seconds, so the page asks for the password again.` : "No fresh login is needed."}</li>
            <li>An audit event named {e.id} is written.</li>
          </ul>
        )}
        <p className="u-cap">{e.why}</p>
      </div>
    </section>
  )
}
