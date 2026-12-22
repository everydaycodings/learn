// The 80-byte header of Bitcoin's first block, field by field, with the bytes exactly as they are hashed. Static: every value comes from lib/chain.
import { GENESIS, headerHex, le32, reverseHex } from "@/lib/chain"
import "./chain.css"

const when = new Date(GENESIS.time * 1000).toISOString().replace("T", " ").replace(".000Z", " UTC")
const ROWS: { field: string; at: number; size: number; shown: string; stored: string }[] = [
  { field: "version", at: 0, size: 4, shown: String(GENESIS.version), stored: le32(GENESIS.version) },
  { field: "previous block hash", at: 4, size: 32, shown: "none: all zeros", stored: reverseHex(GENESIS.prev) },
  { field: "Merkle root", at: 36, size: 32, shown: GENESIS.merkleRoot, stored: reverseHex(GENESIS.merkleRoot) },
  { field: "time", at: 68, size: 4, shown: `${GENESIS.time} (${when})`, stored: le32(GENESIS.time) },
  { field: "bits (the target)", at: 72, size: 4, shown: `0x${GENESIS.bits.toString(16)}`, stored: le32(GENESIS.bits) },
  { field: "nonce", at: 76, size: 4, shown: String(GENESIS.nonce), stored: le32(GENESIS.nonce) },
]

export function HeaderTable() {
  const joined = ROWS.map((r) => r.stored).join("")
  return (
    <div className="chain-scroll">
      <table className="chain-tbl">
        <caption>The 80 bytes, in the order they are hashed. The two hashes are stored with their bytes reversed.</caption>
        <thead><tr><th scope="col">Field</th><th scope="col" className="num">At byte</th><th scope="col" className="num">Bytes</th><th scope="col">Value as people write it</th><th scope="col">Stored bytes (hex)</th></tr></thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.field}>
              <th scope="row">{r.field}</th><td className="num">{r.at}</td><td className="num">{r.size}</td>
              <td className="mono" style={{ overflowWrap: "anywhere" }}>{r.shown}</td>
              <td className="mono" style={{ overflowWrap: "anywhere" }}>{r.stored.length > 24 ? `${r.stored.slice(0, 16)}…${r.stored.slice(-8)}` : r.stored}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="u-cap">{joined === headerHex(GENESIS) ? "Joined, these fields are exactly the 80 bytes the listing hashes." : ""}</p>
    </div>
  )
}
