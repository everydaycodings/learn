// Small pieces shared by the RSA figures.
import type { ReactNode } from "react"
import { KeyIcon, LockKeyIcon } from "@phosphor-icons/react"
import { letterNumber, numberLetter } from "@/lib/rsa"

export type Tone = "data" | "key" | "lock"
const CLS: Record<Tone, string> = { data: "", key: " is-key", lock: " is-lock" }

/** A row of numbers or letters in one tone. `hot` marks the one being worked on. */
export function Cells({ label, values, tone = "data", hot, same }: { label: string; values: (string | number)[]; tone?: Tone; hot?: number; same?: boolean[] }) {
  return (
    <div className="rs-row" role="group" aria-label={label}>
      <span className="rs-name" aria-hidden>{label}</span>
      <div className="rs-cells">
        {values.map((v, i) => (
          <span key={i} className={`rs-cell${CLS[tone]}${hot === i ? " is-hot" : ""}${hot !== undefined && hot !== i ? " is-dim" : ""}${same?.[i] ? " is-same" : ""}`}>{v}</span>
        ))}
      </div>
    </div>
  )
}

export const Pill = ({ kind, children }: { kind: "public" | "private"; children: ReactNode }) => (
  <span className="rs-pill">
    {kind === "public" ? <KeyIcon size={16} weight="duotone" aria-hidden /> : <LockKeyIcon size={16} weight="duotone" aria-hidden />}
    {children}
  </span>
)

/** A number 1 to 26 as its letter, or "?" when it is not a letter. */
export const asLetter = (n: number) => (n >= 1 && n <= 26 ? numberLetter(n) : "?")
export const lettersOf = (word: string) => word.split("")
export const numbersOf = (word: string) => word.split("").map(letterNumber)
