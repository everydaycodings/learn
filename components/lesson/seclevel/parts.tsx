import type { ReactNode } from "react"
import "./seclevel.css"

type Tone = "key" | "data" | "lock" | "off" | ""
export function Chip({ tone = "", name, note }: { tone?: Tone; name: ReactNode; note?: ReactNode }) {
  return (
    <li className={`sl-chip${tone ? ` sl-chip--${tone}` : ""}`}>
      <b>{name}</b>
      {note ? <span className="u-cap">{note}</span> : null}
    </li>
  )
}

export function World({ title, secure, children }: { title: string; secure?: boolean; children: ReactNode }) {
  return (
    <section className={`sl-world${secure ? " sl-world--secure" : ""}`} aria-label={title}>
      <h4>{title}</h4>
      <ul className="sl-stack">{children}</ul>
    </section>
  )
}
