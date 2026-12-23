"use client"
// A table drawn as its columns, each with the reason it exists. Amber outline = the key column, dashed outline plus a tag = hashed or encrypted.
import { TABLES, type Table } from "@/lib/authplan"
import "./ap.css"

export function TableCard({ table }: { table: Table }) {
  return (
    <div className="ap-card">
      <h4><span className="mono">{table.name}</span></h4>
      <p>{table.summary}</p>
      <ul className="ap-cols">
        {table.cols.map((c) => (
          <li key={c.name} className={`ap-col${c.key ? " is-key" : ""}${c.lock ? " is-lock" : ""}`}>
            <span className="mono">{c.name}<span className="ap-tag">{c.type}</span>{c.key && <span className="ap-tag">key</span>}{c.lock && <span className="ap-tag">{c.lock === "hash" ? "stored hashed" : "stored encrypted"}</span>}</span>
            <span>{c.why}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export const byId = (...ids: string[]) => ids.map((i) => TABLES.find((t) => t.id === i)!)
