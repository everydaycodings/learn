"use client"
// Level 1 figure: click one of the eleven flows and see the tables it touches, the attack it must withstand, and the control. All text comes from lib/authplan.ts.
import { useState } from "react"
import { FLOWS, flowOf } from "@/lib/authplan"
import { TableChips } from "./chips"
import "./ap.css"

export function FlowMap() {
  const [id, setId] = useState("signup")
  const f = flowOf(id)
  return (
    <section className="ap-flow u-panel" aria-label="Map of the flows">
      <ul className="ap-flows">
        {FLOWS.map((x) => (
          <li key={x.id}>
            <button type="button" className="u-btn-quiet" aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.name}</button>
          </li>
        ))}
      </ul>
      <div className="ap-detail" role="status" aria-live="polite">
        <h3>{f.name}</h3>
        <p>{f.steps}</p>
        <TableChips lit={f.tables} />
        <p className="u-cap">{f.name} touches {f.tables.length} of 7 tables.</p>
        <p className="ap-threat"><b>The attack it must withstand</b>{f.attack}</p>
        <p className="ap-ctl"><b>The control</b>{f.control}</p>
        <ul className="ap-links">
          {f.lessons.map((l) => <li key={l.href}><a className="u-link" href={l.href}>{l.title}</a></li>)}
        </ul>
      </div>
    </section>
  )
}
