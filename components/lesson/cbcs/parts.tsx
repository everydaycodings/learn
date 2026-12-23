// Small shared pieces: a bar of 16-byte blocks, byte cells of a short sample, a legend and a field list.
import { blockMap, type Bytes, type Pattern, type Subsample, toHex } from "@/lib/cbcs"

export type BlockState = "locked" | "open"

/** One cell per whole 16-byte block of a protected range of `size` bytes, plus a dashed cell for the partial block at the end. `bad` marks blocks that came out wrong. */
export function BlockBar({ size, pattern, state, label, bad = [], now = -1, numbers = true, partialLocked = false }: { size: number; pattern: Pattern; state: BlockState; label: string; bad?: number[]; now?: number; numbers?: boolean; partialLocked?: boolean }) {
  const map = blockMap(size, pattern)
  const rest = size % 16
  return (
    <ul className="cs-bar" role="img" aria-label={label}>
      {map.map((enc, i) => (
        <li key={i} aria-hidden className={`cs-blk ${bad.includes(i) ? "is-bad" : enc ? `is-${state}` : "is-clear"}${i === now ? " is-now" : ""}`}>
          {numbers ? (bad.includes(i) ? `${i}!` : i) : ""}
        </li>
      ))}
      {rest > 0 && <li aria-hidden className={`cs-blk is-part${partialLocked ? " is-locked" : ""}`}>{rest}B</li>}
    </ul>
  )
}

export function BlockLegend({ state, partial = true }: { state: BlockState; partial?: boolean }) {
  return (
    <ul className="cs-legend">
      <li><span className="cs-sw is-clear" aria-hidden /> clear: outline only</li>
      <li><span className={`cs-sw is-${state}`} aria-hidden /> {state === "locked" ? "encrypted: stripes and a thick base" : "decrypted: thick base"}</li>
      {partial && <li><span className="cs-sw is-part" aria-hidden /> dashed: the partial block at the end, always clear</li>}
    </ul>
  )
}

/** The bytes of a short sample: clear ranges outlined, the encrypted runs marked. */
export function ByteCells({ bytes, locked, state, label }: { bytes: Bytes; locked: boolean[]; state: BlockState; label: string }) {
  return (
    <ul className="cs-bytes" role="img" aria-label={label}>
      {bytes.map((b, i) => <li key={i} aria-hidden className={`cs-byte ${locked[i] ? `is-${state}` : "is-clear"}`}>{toHex([b])}</li>)}
    </ul>
  )
}

/** Which bytes of a whole sample sit in an encrypted run. */
export function lockedBytes(size: number, subs: Subsample[], runs: (n: number) => [number, number][]): boolean[] {
  const m = new Array<boolean>(size).fill(false)
  let o = 0
  for (const s of subs) {
    o += s.clear
    for (const [a, b] of runs(s.prot)) for (let i = o + a; i < o + b; i++) m[i] = true
    o += s.prot
  }
  return m
}

export type Field = { hex: string; name: string; note: string; key?: boolean; isNew?: boolean }
export function Fields({ rows, label }: { rows: Field[]; label: string }) {
  return (
    <ul className="cs-fields" aria-label={label}>
      {rows.map((r, i) => (
        <li key={i} className={`${r.key ? "is-key" : ""}${r.isNew ? " is-new" : ""}`.trim() || undefined}>
          <code>{r.hex}</code>
          <span><b>{r.name}</b> {r.note}</span>
        </li>
      ))}
    </ul>
  )
}
