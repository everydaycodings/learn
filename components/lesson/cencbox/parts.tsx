// Small shared pieces: byte cells with clear and protected ranges, a field list, the box tree.
import { protectedRanges, toHex, type Bytes, type Subsample } from "@/lib/cencbox"

export type CellState = "locked" | "open"

/** The bytes of one sample as a grid. Protected bytes have a thick base; red when locked, blue when decrypted. `blocks` numbers each 16-byte block of keystream. */
export function SampleCells({ bytes, subsamples, state, label, blocks = false }: { bytes: Bytes; subsamples: Subsample[] | null; state: CellState; label: string; blocks?: boolean }) {
  const prot = new Array<number>(bytes.length).fill(-1) // index of each protected byte inside the protected stream, -1 for clear
  let used = 0
  for (const [s, t] of protectedRanges(bytes.length, subsamples)) for (let i = s; i < t; i++) prot[i] = used++
  return (
    <ul className={`cx-cells${blocks ? " has-blocks" : ""}`} role="img" aria-label={label}>
      {bytes.map((b, i) => {
        const p = prot[i]
        const blockStart = blocks && p >= 0 && (p % 16 === 0 || p === 0)
        return (
          <li
            key={i}
            aria-hidden
            className={`cx-b ${p >= 0 ? `is-prot is-${state}` : "is-clear"}${p >= 0 && Math.floor(p / 16) % 2 === 1 ? " is-odd" : ""}`}
            data-block={blockStart ? `b${Math.floor(p / 16)}` : undefined}
          >
            {toHex([b])}
          </li>
        )
      })}
    </ul>
  )
}

export function CellLegend({ state }: { state: CellState }) {
  return (
    <ul className="cx-legend">
      <li><span className="cx-sw is-clear" aria-hidden /> clear: outline only</li>
      <li><span className={`cx-sw is-${state}`} aria-hidden /> protected: thick base, {state === "locked" ? "encrypted" : "decrypted"}</li>
    </ul>
  )
}

export type Field = { hex: string; name: string; note: string; key?: boolean }
export function Fields({ rows, label }: { rows: Field[]; label: string }) {
  return (
    <ul className="cx-fields" aria-label={label}>
      {rows.map((r, i) => (
        <li key={i} className={r.key ? "is-key" : undefined}>
          <code>{r.hex}</code>
          <span><b>{r.name}</b> {r.note}</span>
        </li>
      ))}
    </ul>
  )
}
