// Small pieces shared by the JWT figures.
import { CheckCircle, Circle, MinusCircle, XCircle } from "@phosphor-icons/react"
import { split, type Step, type StepStatus } from "@/lib/jwt"
import "./jw.css"

/** The three parts of a token, each with its name, so that colour is never the only cue. `off` greys parts out. */
export function TokenView({ token, label, off = [], mark }: { token: string; label: string; off?: ("header" | "payload" | "signature")[]; mark?: Partial<Record<"header" | "payload" | "signature", [number, number]>> }) {
  const parts = split(token)
  const kinds = ["header", "payload", "signature"] as const
  const names = { header: "Header", payload: "Payload", signature: "Signature" }
  return (
    <p className="jw-token" role="group" aria-label={label}>
      {kinds.map((k, i) => {
        const text = parts[i], m = mark?.[k]
        return (
          <span key={k} className="jw-seg" data-kind={k} data-off={off.includes(k) ? "true" : undefined}>
            <b>{names[k]}{i < 2 ? " (then a dot)" : ""}</b>
            <code>{m ? <>{text.slice(0, m[0])}<mark>{text.slice(m[0], m[1])}</mark>{text.slice(m[1])}</> : text}</code>
          </span>
        )
      })}
    </p>
  )
}

/** JSON text laid out for reading; text that is not JSON is shown as it is. */
export function pretty(text: string | null): string {
  if (text === null) return "(not readable)"
  try { return JSON.stringify(JSON.parse(text), null, 2) } catch { return text }
}

const ICON = { pass: CheckCircle, fail: XCircle, skipped: MinusCircle, unreached: Circle } as const
export const STATUS_WORD: Record<StepStatus, string> = { pass: "Passed", fail: "Failed", skipped: "Skipped", unreached: "Not reached" }
export function StatusIcon({ status, size = 18 }: { status: StepStatus; size?: number }) {
  const Icon = ICON[status]
  return <Icon size={size} weight={status === "pass" || status === "fail" ? "fill" : "regular"} aria-hidden />
}

/** The checks of one server, in order, each with its result in words. */
export function CheckList({ steps, label }: { steps: Step[]; label: string }) {
  return (
    <ol className="jw-checks" aria-label={label}>
      {steps.map((s) => (
        <li key={s.id} data-status={s.status}>
          <StatusIcon status={s.status} />
          <span><span>{s.label}</span><small>{STATUS_WORD[s.status]}{s.note ? `. ${s.note}` : ""}</small></span>
        </li>
      ))}
    </ol>
  )
}
