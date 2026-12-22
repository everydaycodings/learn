// Recompute the hash of the first Bitcoin block (block 0, the "genesis block") from its 80-byte header. Node built-ins only.
// Layout: https://developer.bitcoin.org/reference/block_chain.html#block-headers (hashes in internal byte order, other numbers little-endian).
// Values: https://blockstream.info/api/block/000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f
import { createHash } from "node:crypto"

const VERSION = 1
const PREV = "0".repeat(64)
const MERKLE_ROOT = "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b"
const TIME = 1231006505 // seconds since 1 January 1970, UTC
const BITS = 0x1d00ffff // the target, in Bitcoin's short notation
const NONCE = 2083236893
const PUBLISHED = "000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f"

const sha = (b: Buffer) => createHash("sha256").update(b).digest()

// @step header
function le32(n: number): Buffer {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(n) // @note Four bytes, the least significant first.
  return b
}

function headerBytes(version: number, prev: string, root: string, time: number, bits: number, nonce: number, reverseRoot = true): Buffer {
  const r = Buffer.from(root, "hex")
  return Buffer.concat([le32(version), Buffer.from(prev, "hex").reverse(), reverseRoot ? Buffer.from(r).reverse() : r, le32(time), le32(bits), le32(nonce)]) // @note The two hashes are stored with their bytes in reverse order compared with how people write them.
}
// @end

// @step hash
function blockId(header: Buffer): string {
  const twice = sha(sha(header)) // @note SHA-256 applied to the SHA-256 of the header.
  return twice.reverse().toString("hex") // @note The digest is shown with its bytes reversed. That is why a valid hash starts with zeros when written out.
}
// @end

// @step target
function targetHex(bits: number): string {
  const exponent = bits >>> 24, mantissa = bits & 0xffffff
  return (mantissa.toString(16).padStart(6, "0") + "00".repeat(exponent - 3)).padStart(64, "0") // @note The mantissa, then exponent - 3 zero bytes: 0x1d00ffff means ffff followed by 26 zero bytes.
}

function zeroBits(h: string): number {
  const v = BigInt("0x" + h)
  return v === 0n ? 256 : 256 - v.toString(2).length
}
// @end

// @step run
const yes = (b: boolean) => (b ? "yes" : "no")
const header = headerBytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE)
const ours = blockId(header)
const target = targetHex(BITS)
console.log("header bytes        :", header.length)
console.log("header (hex)        :", header.toString("hex"))
console.log("SHA-256 twice, raw  :", sha(sha(header)).toString("hex"))
console.log("reversed (as shown) :", ours)
console.log("published hash      :", PUBLISHED)
console.log("matches published   :", yes(ours === PUBLISHED))
console.log("target from bits    :", target)
console.log("hash at most target :", yes(ours <= target))
console.log("leading zero bits   :", zeroBits(ours))
const other = blockId(headerBytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE + 1))
console.log("nonce plus one      :", other.slice(0, 12), "matches:", yes(other === PUBLISHED), "meets target:", yes(other <= target))
const wrong = blockId(headerBytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE, false))
console.log("root not reversed   :", wrong.slice(0, 12), "matches:", yes(wrong === PUBLISHED))
// @end
