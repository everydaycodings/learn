// A row of bytes as small hex boxes. tone: data (blue) or key (amber). The caption names it, so colour is never the only cue.
import "./rnd.css"

const hx = (b: number) => b.toString(16).padStart(2, "0")

export function Hex({ bytes, tone = "data", label, limit }: { bytes: number[]; tone?: "data" | "key"; label: string; limit?: number }) {
  const shown = limit && bytes.length > limit ? bytes.slice(0, limit) : bytes
  return (
    <span className={`rnd-run rnd-t-${tone}`} role="img" aria-label={`${label}: ${bytes.map(hx).join(" ")}`}>
      {shown.map((b, i) => <i key={i} aria-hidden>{hx(b)}</i>)}
      {shown.length < bytes.length && <em aria-hidden>… {bytes.length} bytes</em>}
    </span>
  )
}
