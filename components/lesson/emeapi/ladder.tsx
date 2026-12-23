"use client"
// The ten calls and events of one EME playback, in order, with the one that is happening marked.
import { FLOW } from "@/lib/emeapi"
import "./ea.css"

const WHO: Record<string, string> = { page: "your page", browser: "the browser", server: "license server" }

export function Ladder({ at, compact }: { at: number; compact?: boolean }) {
  return (
    <ol className={`ea-ladder${compact ? " is-compact" : ""}`} aria-label="The calls and events, in order">
      {FLOW.map((s, i) => {
        const state = i < at ? "is-done" : i === at ? "is-on" : "is-later"
        return (
          <li key={s.id} className={`ea-row ea-${s.who} ${state}`} aria-current={i === at ? "step" : undefined}>
            <span className="ea-who">{WHO[s.who]}</span>
            <code className="ea-call">{s.call}</code>
            {!compact && <span className="ea-gives">{s.gives}{s.sec ? ` (EME ${s.sec})` : ""}</span>}
          </li>
        )
      })}
    </ol>
  )
}

export function Payload({ title, body }: { title: string; body: string }) {
  return (
    <div className="ea-payload">
      <p className="ea-h">{title}</p>
      <pre className="ea-pre mono" tabIndex={0}>{body}</pre>
    </div>
  )
}
