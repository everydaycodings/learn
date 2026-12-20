// A row of bytes as small hex boxes that wrap. tone: data (blue), key (amber), lock (red, ciphertext), faint.
// The caption names it, so colour is never the only cue; changed bytes are outlined and bold.
import "./ae.css"

export type Tone = "data" | "key" | "lock" | "faint"
const hx = (b: number) => b.toString(16).padStart(2, "0")

export function Run({ bytes, tone = "data", label, limit, mark }: { bytes: number[]; tone?: Tone; label: string; limit?: number; mark?: (i: number) => boolean }) {
  const shown = limit && bytes.length > limit ? bytes.slice(0, limit) : bytes
  return (
    <span className={`ae-run ae-t-${tone}`} role="img" aria-label={`${label}: ${bytes.map(hx).join(" ")}`}>
      {shown.map((b, i) => <i key={i} className={mark?.(i) ? "is-mark" : undefined} aria-hidden>{hx(b)}</i>)}
      {shown.length < bytes.length && <em aria-hidden>… {bytes.length} bytes</em>}
    </span>
  )
}

/** Text with the characters that differ from `base` marked. */
export function Msg({ text, base }: { text: string; base?: string }) {
  return <p className="ae-msg">{base ? text.split("").map((c, i) => (c !== base[i] ? <mark key={i}>{c}</mark> : c)) : text}</p>
}
