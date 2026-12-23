"use client"
// The seven tables as small chips. The ones a flow touches get a solid thick outline and the word "touched": never colour alone.
import { TABLES, type TableId } from "@/lib/authplan"
import "./ap.css"

export function TableChips({ lit }: { lit: TableId[] }) {
  return (
    <ul className="ap-chips" aria-label="The seven tables">
      {TABLES.map((t) => {
        const on = lit.includes(t.id)
        return (
          <li key={t.id} className={`ap-chip${on ? " is-lit" : ""}`}>
            <span className="mono">{t.name}</span>
            <small>{on ? "touched" : "not used"}</small>
          </li>
        )
      })}
    </ul>
  )
}
