import type { Line } from "@/lib/passkeyapp"
import "./px.css"

/** One line per check, in words: "ok" or "FAIL", never colour alone. */
export function Lines({ lines, label }: { lines: Line[]; label: string }) {
  return (
    <ul className="px-lines" aria-label={label}>
      {lines.map((l) => (
        <li key={l.name} className={l.ok ? "" : "is-bad"}>
          <b>{l.name}</b>
          <span>{l.ok ? "ok" : "FAIL"}</span>
          <span className="mono">{l.detail}</span>
        </li>
      ))}
    </ul>
  )
}
