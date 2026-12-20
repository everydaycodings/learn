// A row of bytes as small hex boxes that wrap. tone: data (blue) or key (amber). The caption names it, so colour is never the only cue.
import "./kd.css"

export type Tone = "data" | "key"
const hx = (b: number) => b.toString(16).padStart(2, "0")

export function KdRun({ bytes, tone = "data", label, limit, mark }: { bytes: number[]; tone?: Tone; label: string; limit?: number; mark?: (i: number) => "mark" | "diff" | undefined }) {
  const shown = limit && bytes.length > limit ? bytes.slice(0, limit) : bytes
  return (
    <span className={`kd-run kd-t-${tone}`} role="img" aria-label={`${label}: ${bytes.map(hx).join(" ")}`}>
      {shown.map((b, i) => {
        const m = mark?.(i)
        return <i key={i} className={m ? `is-${m}` : undefined} aria-hidden>{hx(b)}</i>
      })}
      {shown.length < bytes.length && <em aria-hidden>… {bytes.length} bytes</em>}
    </span>
  )
}
