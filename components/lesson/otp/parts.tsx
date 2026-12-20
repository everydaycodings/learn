// Small shared pieces for the one-time pad lesson: a row of bytes, number grouping and a bit string.
import type { ReactNode } from "react"
import { toHex, type Bytes } from "@/lib/otp"
import "./otp.css"

export const hx = (b: number) => b.toString(16).padStart(2, "0")
export const bits = (b: number) => b.toString(2).padStart(8, "0")
/** 281474976710656 becomes "281,474,976,710,656". Fixed format, so server and browser agree. */
export const group = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")

export type Tone = "data" | "key" | "lock"
const TONE_NAME: Record<Tone, string> = { data: "message", key: "key", lock: "locked" }

/** A labelled row of bytes. `letters` shows the character above each hex value. Tone: blue data, amber key, red locked. */
export function Row({ label, bytes, tone, letters, hot, className }: { label: ReactNode; bytes: Bytes; tone: Tone; letters?: string; hot?: number[]; className?: string }) {
  const name = typeof label === "string" ? label : TONE_NAME[tone]
  return (
    <div className={`otp-rowbox otp-${tone}${className ? ` ${className}` : ""}`}>
      <p className="otp-label">{label}</p>
      <ol className="otp-row" aria-label={`${name}: ${letters ? `${letters}, ` : ""}${toHex(bytes)}`}>
        {bytes.map((b, i) => (
          <li key={i} className={hot?.includes(i) ? "is-hot" : undefined} aria-hidden>
            <b>{letters ? (letters[i] === " " ? "\u00a0" : letters[i]) : "\u00a0"}</b>
            <span>{hx(b)}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export const Op = ({ children }: { children: string }) => <p className="otp-op" aria-hidden>{children}</p>
