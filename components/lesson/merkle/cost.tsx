// Two computed tables: the three ways to check one piece, and what a proof costs as the number of pieces grows. Server-safe: no state.
import { COST_SIZES, PIECE_BYTES, cost } from "@/lib/merkle"
import "./merkle.css"

const n = (x: number) => x.toLocaleString("en-US")
/** Bytes in plain words, with 1 KB = 1,000 bytes. */
export function human(bytes: number): string {
  for (const [unit, size] of [["TB", 1e12], ["GB", 1e9], ["MB", 1e6], ["KB", 1e3]] as const) if (bytes >= size) return `${n(bytes / size)} ${unit}`
  return `${n(bytes)} bytes`
}

/** One file of 1,000,000 pieces of 1,000 bytes, and what you must download to check one piece. */
export function Compare() {
  const c = cost(1_000_000)
  return (
    <div className="mk-scroll">
      <table className="mk-tbl">
        <caption>Checking one piece of a file of {n(c.leaves)} pieces ({human(c.fileBytes)} in all)</caption>
        <thead><tr><th scope="col">What you hold</th><th scope="col">What you must download to check one piece</th><th scope="col">Bytes</th></tr></thead>
        <tbody>
          <tr><td className="mk-name">One hash of the whole file</td><td>The whole file</td><td className="num">{n(c.fileBytes)}</td></tr>
          <tr><td className="mk-name">A hash of the list of {n(c.leaves)} piece hashes</td><td>The whole list, then the piece ({n(PIECE_BYTES)} bytes)</td><td className="num">{n(c.listBytes + PIECE_BYTES)}</td></tr>
          <tr><td className="mk-name">The root of a tree</td><td>{c.hashes} hashes ({n(c.proofBytes)} bytes), then the piece ({n(PIECE_BYTES)} bytes)</td><td className="num">{n(c.proofBytes + PIECE_BYTES)}</td></tr>
        </tbody>
      </table>
    </div>
  )
}

/** What a proof costs for 8, 1,000, a million and a billion pieces. */
export function ProofSizes() {
  return (
    <div className="mk-scroll">
      <table className="mk-tbl">
        <caption>The most hashes a proof needs, and what it weighs (each hash is 32 bytes, 1 KB is 1,000 bytes)</caption>
        <thead><tr><th scope="col">Pieces</th><th scope="col">Hashes in a proof</th><th scope="col">Proof</th><th scope="col">A list of every hash</th></tr></thead>
        <tbody>
          {COST_SIZES.map((size) => {
            const c = cost(size)
            return <tr key={size}><td className="num">{n(size)}</td><td className="num">{c.hashes}</td><td className="num">{human(c.proofBytes)}</td><td className="num">{human(c.listBytes)}</td></tr>
          })}
        </tbody>
      </table>
    </div>
  )
}
