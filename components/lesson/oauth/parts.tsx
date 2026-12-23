"use client"
import type { ReactNode } from "react"
import "./oa.css"

/** A list of name and value rows. Values are code. */
export function Kv({ rows, label }: { rows: [string, ReactNode, string?][]; label: string }) {
  return (
    <table className="oa-kv" aria-label={label}>
      <tbody>
        {rows.map(([k, v, note]) => (
          <tr key={k}>
            <th scope="row" className="mono">{k}</th>
            <td className="mono">{v}</td>
            {note !== undefined && <td className="oa-note">{note}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export const Chip = ({ children, kind = "data" }: { children: ReactNode; kind?: "data" | "key" | "lock" }) => <span className={`oa-chip oa-chip--${kind} mono`}>{children}</span>
