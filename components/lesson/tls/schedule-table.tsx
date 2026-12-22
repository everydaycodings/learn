"use client"
// The key schedule as a list: each row is one HKDF call with its real output from the RFC 8448 trace.
import { R, SCHEDULE_LABELS, short } from "./data"
import "./tls.css"

export function ScheduleTable({ only }: { only?: string[] }) {
  const rows = R.schedule.steps.filter((s) => !only || only.includes(s.id))
  return (
    <ol className="tls-sched" aria-label="The key schedule, one row per HKDF call">
      {rows.map((s) => (
        <li key={s.id} className={s.id.startsWith("derived") ? "is-derived" : undefined}>
          <b>{SCHEDULE_LABELS[s.id]}</b>
          <span className="tls-how">{s.how}</span>
          <code className="mono tls-val">{short(s.value, 10)}</code>
        </li>
      ))}
    </ol>
  )
}
