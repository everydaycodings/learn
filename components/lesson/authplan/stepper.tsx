"use client"
// The two listings on the generic step player: the schema (tables, connection, helpers, spending a token, proof) and the lifecycle (rules, transition).
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { EVENTS, FRESH, PROOF_BY, PROOF_CLAIMS, STATES, TOKEN_TTL, needsReauth, nextState, normaliseEmail, revokeWhich, tokenUsable } from "@/lib/authplan"
import { TableCard, byId } from "./cards"
import "./ap.css"

const DEFAULT = "  Alice@Example.COM "

export function SchemaStepper({ listings }: { listings: CodeListing[] }) {
  const [email, setEmail] = useState(DEFAULT)
  const steps: PlayerStep[] = useMemo(() => {
    const tries: [string, string, number | null, number][] = [
      ["right link, first use", "reset_password", null, 10], ["a verification link used for a reset", "verify_email", null, 10],
      ["the same link, second use", "reset_password", 10, 11], [`one second after ${TOKEN_TTL} s`, "reset_password", null, TOKEN_TTL + 1],
    ]
    return [
      { title: "People and their logins", region: "people", figure: <div className="ap-fig">{byId("users", "accounts").map((t) => <TableCard key={t.id} table={t} />)}</div>,
        text: <p>Two tables. The user is one person with a normalised, unique email. Each way to log in is a row in accounts, and the pair (provider, subject) is unique. Click a line of the listing to read why it is there.</p> },
      { title: "Sessions and emailed links", region: "sessions", figure: <div className="ap-fig">{byId("sessions", "tokens").map((t) => <TableCard key={t.id} table={t} />)}</div>,
        text: <p>Both tables are keyed by a hash. The cookie and the link carry the random value, the database holds only its SHA-256, so reading the table gives an attacker nothing to send.</p> },
      { title: "Secrets and the record", region: "secrets", figure: <div className="ap-fig">{byId("twofactor", "recovery", "audit").map((t) => <TableCard key={t.id} table={t} />)}</div>,
        text: <p>The authenticator secret is encrypted because the server must read it back. Recovery codes are hashed. The audit table is the only one that does not cascade.</p> },
      { title: "Open a connection", region: "open", figure: <p className="u-verdict">PRAGMA foreign_keys = ON, then the seven CREATE TABLE statements and the indexes run in order.</p>,
        text: <p>SQLite treats foreign keys as optional until the connection says otherwise. Skip this line and the delete in the last step leaves every session behind.</p> },
      { title: "Normalise and hash", region: "helpers", figure: (
          <div className="ap-fig">
            <p className="u-cap">The key for {JSON.stringify(email)} is</p>
            <p className="ap-col"><span className="mono">{normaliseEmail(email)}</span></p>
          </div>),
        text: <p>The email is normalised before it is stored or looked up. Type any spelling of alice&apos;s address under the player and the key stays the same. Tokens come from the operating system&apos;s random generator and only their SHA-256 is stored.</p> },
      { title: "Spend a token once", region: "consume", figure: (
          <table className="ap-tbl"><caption>Four tries at one reset link</caption><thead><tr><th scope="col">Try</th><th scope="col">Result</th></tr></thead>
            <tbody>{tries.map(([n, p, u, now]) => <tr key={n}><td>{n}</td><td>{tokenUsable("reset_password", p, u, TOKEN_TTL, now) ? "spent, returns the user" : "refused, returns nothing"}</td></tr>)}</tbody></table>),
        text: <p>One UPDATE finds an unused, unexpired token of the right purpose and marks it used in the same breath. A wrong, spent or expired token all look the same to the caller.</p> },
      { title: "Try to break it", region: "prove", figure: (
          <ul className="ap-proof">{PROOF_CLAIMS.map((c) => <li key={c}><span>{c}</span><small>Held by {PROOF_BY[c]}</small></li>)}</ul>),
        text: <p>Ten attempts, each aimed at one constraint. Eight inserts or updates must fail, and two deletes must do what the foreign keys say. The check ran this listing and all ten held.</p> },
    ]
  }, [email])
  return (
    <StepPlayer label="The schema listing, step by step" listings={listings} steps={steps} checkedLabel="Ran against SQLite in Node 24 and Python 3.12, with tests that break every constraint"
      header={
        <div className="u-field">
          <label htmlFor="ap-email">An email to normalise</label>
          <input id="ap-email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="button" className="u-btn-quiet" onClick={() => setEmail(DEFAULT)}>Back to the start</button>
        </div>
      } />
  )
}

export function LifecycleStepper({ listings }: { listings: CodeListing[] }) {
  const [state, setState] = useState("active")
  const [event, setEvent] = useState("change_password")
  const [age, setAge] = useState(120)
  const steps: PlayerStep[] = useMemo(() => {
    const e = EVENTS.find((x) => x.id === event)!
    const to = nextState(state, event)
    const stale = needsReauth(event, age)
    const ids = ["phone", "laptop", "mallory"]
    const ended = to === "refused" || stale ? [] : revokeWhich(event, ids, "laptop")
    return [
      { title: "The table", region: "rules", figure: (
          <div className="ap-fig"><table className="ap-tbl"><caption>{EVENTS.length} events</caption><thead><tr><th scope="col">Event</th><th scope="col">From</th><th scope="col">Sessions ended</th></tr></thead>
            <tbody>{EVENTS.map((x) => <tr key={x.id}><td className="mono">{x.id}</td><td>{x.from.join(", ")}</td><td>{x.revoke}</td></tr>)}</tbody></table></div>),
        text: <p>The whole design is data: where each event may start, where it ends, whom to tell, which sessions to end, whether a fresh login is needed. Reading it is the review.</p> },
      { title: "One transition", region: "transition", figure: (
          <ol className="ap-facts">
            <li>Known event: yes.</li>
            <li>{to === "refused" ? `Allowed when ${state}: no. Stops here, nothing changes.` : `Allowed when ${state}: yes, ${state} becomes ${to}.`}</li>
            <li>{to === "refused" ? "Fresh login: not checked." : stale ? `Fresh login: last login was ${age} s ago, the limit is ${FRESH} s. Stops here: sign in again first.` : e.reauth ? `Fresh login: ${age} s ago, fine.` : "Fresh login: not needed."}</li>
            <li>{to === "refused" || stale ? "Sessions ended: none, nothing ran." : `Sessions ended: ${ended.length ? ended.join(" and ") : "none"} (the request came from laptop).`}</li>
          </ol>),
        text: <p>The checks run in this order, and a refusal at any of them leaves the database untouched. After them one transaction changes the state, ends the sessions, scrubs a deleted account and writes the audit row.</p> },
    ]
  }, [state, event, age])
  return (
    <StepPlayer label="The lifecycle listing, step by step" listings={listings} steps={steps} checkedLabel="Ran against SQLite in Node 24 and Python 3.12: every state and event pair, revocation, re-authentication and rollback"
      header={
        <div className="ap-btns">
          <div className="u-field"><label htmlFor="ap-st">Account state</label>
            <select id="ap-st" value={state} onChange={(e) => setState(e.target.value)}>{STATES.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="u-field"><label htmlFor="ap-ev">Event</label>
            <select id="ap-ev" value={event} onChange={(e) => setEvent(e.target.value)}>{EVENTS.map((x) => <option key={x.id} value={x.id}>{x.id}</option>)}</select></div>
          <div className="u-field"><label htmlFor="ap-age">Seconds since alice last logged in</label>
            <select id="ap-age" value={age} onChange={(e) => setAge(Number(e.target.value))}>{[20, 120, 299, 300, 3600].map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
        </div>
      } />
  )
}
