// API keys: make a key with a prefix and a checksum, read it back, keep only a hash of its secret, and check it. Node built-ins only.
// The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import { crc32 } from "node:zlib"

const hex = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
const crcHex = (text: string) => crc32(text).toString(16).padStart(8, "0")

// @step make
function makeKey(env: string, id: number[], secret: number[]): string {
  const body = `exa_${env}_${hex(id)}_${hex(secret)}` // @note Service name, environment, a public id (4 bytes) and the secret (20 bytes, 160 bits), all joined by underscores. Bytes are written as hex.
  return `${body}_${crcHex(body)}` // @note The checksum is a CRC-32 of everything before it, written as 8 hex characters. It catches typos. It is not secret and not a defence.
}
// @end

function pretend(n: number): [number[], number[]] {
  const pick = (len: number, salt: number) => Array.from({ length: len }, (_, j) => (n * 53 + j * 29 + salt * 17 + 11) % 256)
  return [pick(4, 3), pick(20, 7)]
}

// @step parse
type Parsed = { env: string; id: string; secret: string } | null

function parseKey(key: string): [Parsed, string] {
  if (key === "") return [null, "empty"] // @note An empty key is its own answer, so the log says what really happened.
  const parts = key.split("_")
  const shaped =
    parts.length === 5 && parts[0] === "exa" && ["live", "test"].includes(parts[1]) &&
    [8, 40, 8].every((n, i) => parts[i + 2].length === n) && /^[0-9a-f]+$/.test(parts.slice(2).join(""))
  if (!shaped) return [null, "shape"] // @note Anything that is not exactly this shape is refused before any database is asked: wrong length, capital letters, other characters.
  if (crcHex(key.slice(0, key.lastIndexOf("_"))) !== parts[4]) return [null, "checksum"] // @note A typo or a cut-off paste fails here, with no database work.
  return [{ env: parts[1], id: parts[2], secret: parts[3] }, "ok"]
}
// @end

// @step store
const hashSecret = (secret: string) => createHash("sha256").update(secret).digest("hex") // @note A plain fast hash is right here. The secret is 160 random bits, so there is nothing to guess; a slow hash would only slow every request.

type Row = { label: string; env: string; hash: string; scopes: string[]; revoked: boolean }

class Store {
  rows = new Map<string, Row>()
  lookups = 0

  issue(label: string, env: string, id: number[], secret: number[], scopes: string[]): string {
    const key = makeKey(env, id, secret)
    const [p] = parseKey(key)
    this.rows.set(p!.id, { label, env, hash: hashSecret(p!.secret), scopes, revoked: false }) // @note The row holds the id, a hash of the secret and the rules. The secret itself is never written down.
    return key // @note The only time the full key exists on the server. The caller shows it once.
  }
  // @end

  // @step verify
  verify(key: string, need: string): string {
    const [p, why] = parseKey(key)
    if (p === null) return "refused: " + why
    this.lookups++
    const row = this.rows.get(p.id) // @note The id is public, so looking it up by id is fine. The secret part never goes into a query.
    if (!row) return "refused: unknown"
    if (!timingSafeEqual(Buffer.from(row.hash), Buffer.from(hashSecret(p.secret)))) return "refused: wrong" // @note Compare hashes in constant time. A match on the id alone proves nothing.
    if (row.revoked) return "refused: revoked" // @note Checked after the secret, so a guesser never learns which ids are revoked.
    if (!row.scopes.includes(need)) return "refused: scope" // @note Least privilege: this key may read invoices, nothing else.
    return "ok (" + row.label + ")"
  }
  // @end
}

const real = makeKey("live", [...randomBytes(4)], [...randomBytes(20)])
console.log("real key from the secure generator:", real.length, "characters, shape", parseKey(real)[1])
console.log('crc32 of "123456789"              :', crcHex("123456789"))

const s = new Store()
const [idb, secb] = pretend(1)
const key = s.issue("billing-report", "live", idb, secb, ["invoices:read"])
const [p] = parseKey(key)
console.log("key, shown once                   :", key)
console.log("parts                             : env", p!.env + ", id", p!.id + ", secret", p!.secret.slice(0, 8) + "...")
const row = s.rows.get(p!.id)!
console.log("stored row                        : id", p!.id + ", hash", row.hash.slice(0, 16) + "..., scopes", row.scopes.join(","))
console.log("secret anywhere in the store      :", JSON.stringify([...s.rows]).includes(p!.secret) ? "yes" : "no")
console.log("good key                          :", s.verify(key, "invoices:read"))
console.log("good key, wants invoices:write    :", s.verify(key, "invoices:write"))
console.log("empty key                         :", s.verify("", "invoices:read"))
const typo = key.slice(0, -1) + (key.endsWith("0") ? "1" : "0")
console.log("one character changed             :", s.verify(typo, "invoices:read"))
const [oid, osec] = pretend(2)
console.log("unknown id                        :", s.verify(makeKey("live", oid, osec), "invoices:read"))
console.log("right id, wrong secret            :", s.verify(makeKey("live", idb, osec), "invoices:read"))
const body = `exa_live_${p!.id}_${row.hash.slice(0, 40)}`
console.log("the stored hash used as the key   :", s.verify(`${body}_${crcHex(body)}`, "invoices:read"))
row.revoked = true
console.log("after revoking                    :", s.verify(key, "invoices:read"))
console.log("database lookups                  :", s.lookups, "of 8 requests")
