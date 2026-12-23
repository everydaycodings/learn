// Rotating an API key without downtime, and answering a leak: two keys at once, a grace period, a scanner for committed keys, revoke first. Node built-ins only.
// Time is a number of seconds passed in, so the output is the same on every run. The helpers are the ones from the first listing.
import { createHash, timingSafeEqual } from "node:crypto"
import { crc32 } from "node:zlib"

const crcHex = (text: string) => crc32(text).toString(16).padStart(8, "0")
const hexOf = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0")).join("")

function makeKey(env: string, n: number): string {
  const pick = (len: number, salt: number) => hexOf(Array.from({ length: len }, (_, j) => (n * 53 + j * 29 + salt * 17 + 11) % 256))
  const body = `exa_${env}_${pick(4, 3)}_${pick(20, 7)}`
  return `${body}_${crcHex(body)}`
}

function parseKey(key: string): [string, string] | null {
  const parts = key.split("_")
  const shaped = parts.length === 5 && parts[0] === "exa" && ["live", "test"].includes(parts[1]) &&
    [8, 40, 8].every((n, i) => parts[i + 2].length === n) && /^[0-9a-f]+$/.test(parts.slice(2).join(""))
  return shaped && crcHex(key.slice(0, key.lastIndexOf("_"))) === parts[4] ? [parts[2], parts[3]] : null
}

const hashSecret = (secret: string) => createHash("sha256").update(secret).digest("hex")

type Row = { label: string; hash: string; until: number | null; revoked: boolean; lastUsed: number | null }

class Store {
  rows = new Map<string, Row>()

  issue(key: string, label: string) {
    const [id, secret] = parseKey(key)!
    this.rows.set(id, { label, hash: hashSecret(secret), until: null, revoked: false, lastUsed: null })
  }

  verify(key: string, now: number): string {
    const p = parseKey(key)
    if (p === null) return "refused: malformed"
    const row = this.rows.get(p[0])
    if (!row) return "refused: unknown"
    if (!timingSafeEqual(Buffer.from(row.hash), Buffer.from(hashSecret(p[1])))) return "refused: wrong"
    if (row.revoked) return "refused: revoked"
    if (row.until !== null && now >= row.until) return "refused: expired"
    row.lastUsed = now
    return "ok"
  }

  // @step grace
  retireAt(key: string, t: number) {
    this.rows.get(parseKey(key)![0])!.until = t // @note Give the old key an end time instead of killing it. Programs still holding it keep working until then.
  }
  // @end

  // @step revoke
  revoke(key: string) {
    this.rows.get(parseKey(key)![0])!.revoked = true // @note Revoking is one flag on one row, and it takes effect on the next request. This is why the server keeps a row for every key.
  }
  // @end
}

// @step scan
function scan(text: string): [number, string, string][] {
  const found: [number, string, string][] = []
  text.split("\n").forEach((line, n) => {
    for (let i = 0; i < line.length - 66; i++) {
      if (line.startsWith("exa_", i)) { // @note The prefix is what makes a scan cheap and precise: only text starting with exa_ is a candidate.
        const cand = line.slice(i, i + 67)
        const verdict = parseKey(cand) ? "checksum fits" : "checksum fails, skipped" // @note A candidate whose checksum fails is a typo or a made-up example. Skipping it keeps alerts rare, so people act on them.
        found.push([n + 1, cand.slice(0, 21) + "...", verdict])
      }
    }
  })
  return found
}
// @end

const s = new Store()
// @step issue
const old = makeKey("live", 1)
s.issue(old, "billing-report") // @note The old key is already in use by Alice's script.
const next = makeKey("live", 3)
s.issue(next, "billing-report") // @note Make the second key while the first still works. Two keys, one program: that is the whole trick.
// @end
console.log("t=0    old key in use           :", s.verify(old, 0))
console.log("t=100  old, new one issued      :", s.verify(old, 100))
console.log("t=150  new key                  :", s.verify(next, 150))
s.retireAt(old, 200)
console.log("t=199  old key, grace period    :", s.verify(old, 199))
console.log("t=200  old key, grace is over   :", s.verify(old, 200))
console.log("t=250  new key                  :", s.verify(next, 250))

const file = `API_URL = "https://api.example.com"\nAPI_KEY = "${next}"\nTYPO_KEY = "${next.slice(0, -1)}${next.endsWith("0") ? "1" : "0"}"\n# built from commit 9fceb02d0ae598e95dc970b74767f19372d61af8\n`
console.log("leak: scanner on the committed file")
for (const [n, shown, verdict] of scan(file)) console.log(`  line ${n}: ${shown} ${verdict}`)
s.revoke(next)
console.log("t=300  revoked first            :", s.verify(next, 300))
console.log("last use of the leaked key      : t=" + s.rows.get(parseKey(next)![0])!.lastUsed + " (check it against your own traffic)")
const replacement = makeKey("live", 4)
s.issue(replacement, "billing-report")
console.log("t=310  replacement key          :", s.verify(replacement, 310))
console.log("t=310  leaked key still in git  :", s.verify(next, 310))
