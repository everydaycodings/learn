// Small pieces shared by the hybrid encryption figures: a run of bytes, a named number and a verdict line.
import type { ReactNode } from "react"
import { CheckCircle, WarningCircle } from "@phosphor-icons/react"

export type Tone = "data" | "key" | "lock" | "faint"
const hex2 = (b: number) => b.toString(16).padStart(2, "0")

/** Bytes as small boxes. `mark` outlines chosen bytes, `max` shows the first bytes and says how many more. */
export function Run({ bytes, tone, label, max, mark }: { bytes: number[]; tone: Tone; label: string; max?: number; mark?: (i: number) => boolean }) {
  const shown = max && bytes.length > max ? bytes.slice(0, max) : bytes
  return (
    <span className={`hy-run hy-t-${tone}`} role="img" aria-label={`${label}: ${bytes.map(hex2).join(" ")}`}>
      {shown.map((b, i) => <i key={i} className={mark?.(i) ? "is-mark" : undefined} aria-hidden>{hex2(b)}</i>)}
      {shown.length < bytes.length && <em aria-hidden>and {bytes.length - shown.length} more</em>}
    </span>
  )
}

export function Num({ label, value, tone = "data" }: { label: string; value: ReactNode; tone?: Tone }) {
  return <span className={`hy-num hy-t-${tone}`}><small>{label}</small><b>{value}</b></span>
}

export function Verdict({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <p className={`hy-verdict${ok ? " is-ok" : ""}`}>{ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <WarningCircle size={20} weight="fill" aria-hidden />}<span>{children}</span></p>
}
