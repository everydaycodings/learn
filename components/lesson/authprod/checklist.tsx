"use client"
// The launch checklist from lib/authprod.ts: as a map (source and proof) or as ticks for the Recap.
import { CHECKLIST, GROUPS, INCIDENTS, type Item } from "@/lib/authprod"
import "./ad.css"

const proof = (i: Item) => ("set" in i.proof ? `Test: ${i.proof.set}${i.proof.pySet ? " (TypeScript) and " + i.proof.pySet + " (Python)" : ", both stacks"}` : `By hand: ${i.proof.manual}`)

export function ChecklistMap() {
  return (
    <div className="ad-scroll">
      <table className="ad-tbl">
        <caption>Every launch check, where it comes from and what proves it</caption>
        <thead><tr><th scope="col">Check</th><th scope="col">Source</th><th scope="col">Proof</th></tr></thead>
        <tbody>{CHECKLIST.map((i) => <tr key={i.id}><td>{i.rule}</td><td>{i.asvs}</td><td>{proof(i)}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

export function LaunchList() {
  return (
    <div>
      {GROUPS.map((g) => (
        <section key={g}>
          <h4 className="ad-group">{g}</h4>
          <ul className="ad-list">
            {CHECKLIST.filter((c) => c.group === g).map((c) => (
              <li key={c.id} className="ad-item">
                <label className="u-toggle"><input type="checkbox" /> {c.rule}</label>
                <span className="u-cap">{c.asvs}. {proof(c)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function IncidentTable() {
  return (
    <div className="ad-scroll">
      <table className="ad-tbl">
        <caption>What leaked, what it gives, and what to do</caption>
        <thead><tr><th scope="col">What leaked</th><th scope="col">What the attacker has</th><th scope="col">What you do</th></tr></thead>
        <tbody>{INCIDENTS.map((i) => <tr key={i.id}><td>{i.leaked}</td><td>{i.gets}</td><td>{i.todo}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
