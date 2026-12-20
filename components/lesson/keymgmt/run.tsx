// A row of bytes as small hex boxes that wrap. tone: data (blue), key (amber) or lock (red). The caption names it, so colour is never the only cue.
import "./km.css"

export type Tone = "data" | "key" | "lock"
const hx = (b: number) => b.toString(16).padStart(2, "0")

export function KmRun({ bytes, tone = "data", label, limit }: { bytes: number[]; tone?: Tone; label: string; limit?: number }) {
  const shown = limit && bytes.length > limit ? bytes.slice(0, limit) : bytes
  return (
    <span className={`km-run km-t-${tone}`} role="img" aria-label={`${label}: ${bytes.map(hx).join(" ")}`}>
      {shown.map((b, i) => <i key={i} aria-hidden>{hx(b)}</i>)}
      {shown.length < bytes.length && <em aria-hidden>… {bytes.length} bytes</em>}
    </span>
  )
}
