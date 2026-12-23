import type { ReactNode } from "react"
import type { Row } from "./data"

export function Rows({ rows }: { rows: [string, ReactNode, ("key" | "lock" | "data")?][] }) {
  return (
    <ul className="pv-rows">
      {rows.map(([l, v, role]) => (
        <li key={l}><span className="pv-l">{l}{role === "key" ? " (a secret)" : role === "lock" ? " (locked)" : ""}</span><span className={`pv-v mono${role ? ` is-${role}` : ""}`}>{v}</span></li>
      ))}
    </ul>
  )
}

export function Tree({ rows, label, added = [] }: { rows: Row[]; label: string; added?: string[] }) {
  return (
    <ul className="pv-tree mono" aria-label={label}>
      {rows.map((r, i) => (
        <li key={i} className={added.includes(r.type) ? "is-new" : undefined} style={{ paddingLeft: `${r.depth * 1.1}rem` }}>
          <span>{r.type}</span><span className="pv-n">{r.size} bytes</span>
        </li>
      ))}
    </ul>
  )
}
