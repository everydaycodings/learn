"use client"
// Shared pieces: the token card, the list of nine checks, and the policy ticket. Every value comes from lib/licserver.ts.
import { CheckCircle, MinusCircle, XCircle } from "@phosphor-icons/react"
import { CHECKS, KEYS, span, type Decision, type Mark } from "@/lib/licserver"
import "./licserver.css"

export function TokenCard({ token, title = "The token the player sends" }: { token: string; title?: string }) {
  const dot = token.lastIndexOf(".")
  const f = token.slice(0, dot).split("|")
  const rows = ["Viewer", "Film (key ID)", "Device", "Ends at (second)", "Token ID"]
  return (
    <div className="ls-card">
      <h4>{title}</h4>
      <ul className="ls-rows">
        {rows.map((r, i) => <li key={r}><span className="ls-l">{r}</span><span className="mono">{f[i] ?? "(missing)"}</span></li>)}
        <li><span className="ls-l">Tag (HMAC)</span><span className="mono ls-secret">{token.slice(dot + 1, dot + 17)}…</span></li>
      </ul>
    </div>
  )
}

export function CheckList({ marks, reveal = CHECKS.length, title = "What the server checks, in order" }: { marks: Mark[]; reveal?: number; title?: string }) {
  return (
    <div className="ls-card">
      <h4>{title}</h4>
      <ol className="ls-checks">
        {CHECKS.map((c, i) => {
          const shown = i < reveal
          const m = shown ? marks[i] : "wait"
          const stopped = shown && m === "fail"
          const Icon = !shown || m === "skip" ? MinusCircle : m === "pass" ? CheckCircle : XCircle
          return (
            <li key={c.name} className={`is-${m}`}>
              <Icon size={18} weight="fill" aria-hidden />
              <span>{c.name}<span className="ls-mark">{!shown ? "waiting" : m === "pass" ? "passed" : stopped ? "stopped here" : "not reached"}</span></span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function Ticket({ d, title = "The policy in the license" }: { d: Decision | null; title?: string }) {
  if (!d) return <div className="ls-card"><h4>{title}</h4><p className="u-cap">Waiting for the checks.</p></div>
  if (!d.ok) return <div className="ls-card ls-card--no"><h4>{title}</h4><p className="ls-res" style={{ margin: 0 }}><b>No license.</b> The server answers: <span className="mono">{d.why}</span></p></div>
  const p = d.policy
  return (
    <div className="ls-card ls-card--ok">
      <h4>{title}</h4>
      <ul className="ls-rows">
        <li><span className="ls-l">License lasts</span><span className="num">{span(p.license)} ({p.license} s)</span></li>
        <li><span className="ls-l">Playback after first play</span><span className="num">{span(p.playback)} ({p.playback} s)</span></li>
        <li><span className="ls-l">Kept for offline</span><span>{p.persistent ? "yes" : "no"}</span></li>
        <li><span className="ls-l">Keys inside</span><span className="mono">{p.keys.map((k) => `${KEYS[k].track}: ${k.slice(0, 8)}…`).join(", ")}</span></li>
      </ul>
    </div>
  )
}
