import type { ReactNode } from "react"
import { b64urlToText, type Verdict } from "@/lib/oidc"

export const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s)
const WORD = { pass: "pass", fail: "FAIL", skipped: "skipped", unreached: "not reached" } as const

/** The validation steps, one row each, with a word for every state. */
export function Checklist({ verdict, label }: { verdict: Verdict; label: string }) {
  return (
    <ol className="oi-checks" aria-label={label}>
      {verdict.steps.map((s) => (
        <li key={s.id} data-status={s.status}>
          <span className="oi-st">{WORD[s.status]}</span>
          <span>{s.label}</span>
          {s.note && s.status !== "unreached" ? <span className="oi-note">{s.note}</span> : null}
        </li>
      ))}
    </ol>
  )
}

/** A token as its three parts, cut so that it fits. The signature part has the amber outline. */
export function TokenStrip({ token, payloadChars = 22 }: { token: string; payloadChars?: number }) {
  const [h, p, s] = token.split(".")
  return (
    <p className="oi-strip mono" aria-label={`Token in three parts: header ${h}, claims ${cut(p ?? "", payloadChars)}, signature ${cut(s ?? "", 18)}`}>
      <span>{h}</span>
      <span>{cut(p ?? "", payloadChars)}</span>
      <span className="oi-sigpart">{s ? cut(s, 18) : "(empty)"}</span>
    </p>
  )
}

export const Box = ({ title, children, key_ }: { title: string; children: ReactNode; key_?: boolean }) => (
  <p className={key_ ? "oi-box oi-box--key" : "oi-box"}><b>{title}</b><span className="mono">{children}</span></p>
)

export const textOf = (part: string) => b64urlToText(part) ?? ""
