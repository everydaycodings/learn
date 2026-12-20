// A row of bytes as small hex boxes that wrap. tone: data (blue), key (amber), faint (padding). The caption names it, so colour is never the only cue.
import "./hm.css"

export type Tone = "data" | "key" | "faint"
const hx = (b: number) => b.toString(16).padStart(2, "0")

export function HexRun({ bytes, tone = "data", label, limit, mark }: { bytes: number[]; tone?: Tone; label: string; limit?: number; mark?: (i: number) => boolean }) {
  const shown = limit && bytes.length > limit ? bytes.slice(0, limit) : bytes
  return (
    <span className={`hm-run hm-t-${tone}`} role="img" aria-label={`${label}: ${bytes.map(hx).join(" ")}`}>
      {shown.map((b, i) => <i key={i} className={mark?.(i) ? "is-mark" : undefined} aria-hidden>{hx(b)}</i>)}
      {shown.length < bytes.length && <em aria-hidden>… {bytes.length} bytes</em>}
    </span>
  )
}
