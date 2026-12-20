// Small pieces shared by the SHA-256 figures: a grid of 32-bit words, a grid of bytes and a row of 32 bits.
import { bin32, hx, w8 } from "./data"
import "./sha256.css"

export type WordItem = { label: string; value: number; hot?: boolean }

/** Words as labelled hex cells. `hot` cells are the ones a step touched. */
export function Words({ items, cols = 4, label }: { items: WordItem[]; cols?: number; label: string }) {
  return (
    <div className="sh-words" style={{ "--cols": cols } as React.CSSProperties} role="group" aria-label={label}>
      {items.map((it) => (
        <span key={it.label} className={`sh-w${it.hot ? " is-hot" : ""}`}>
          <i>{it.label}</i>
          <b className="mono">{w8(it.value)}</b>
        </span>
      ))}
    </div>
  )
}

export type ByteKind = "msg" | "mark" | "zero" | "len"
/** Bytes as small hex cells, 8 to a row. The kind changes the outline as well as the tint, so colour is never the only cue. */
export function Bytes({ bytes, kinds, label }: { bytes: number[]; kinds: ByteKind[]; label: string }) {
  return (
    <div className="sh-bytes" role="img" aria-label={`${label}: ${bytes.map(hx).join(" ")}`}>
      {bytes.map((b, i) => (
        <span key={i} className={`sh-by is-${kinds[i]}`} aria-hidden>{hx(b)}</span>
      ))}
    </div>
  )
}

/** A word as 32 bits in four groups of eight. Ones are bold, zeros are faint. */
export function Bits({ value, label }: { value: number; label: string }) {
  return (
    <p className="sh-bits mono" aria-label={`${label}: ${w8(value)}`}>
      <span className="sh-bl" aria-hidden>{label}</span>
      <span aria-hidden>
        {bin32(value).split("").map((c, i) => (c === " " ? " " : <span key={i} className={c === "1" ? "on" : undefined}>{c}</span>))}
      </span>
    </p>
  )
}
