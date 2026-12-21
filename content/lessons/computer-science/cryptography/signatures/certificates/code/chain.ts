// A certificate chain checked from scratch, with the toy signature of the last lesson. It is a toy: with 19 points anyone can find a private key.
// Run with: node chain.ts
import { createHash } from "node:crypto"

type Point = [number, number] | null // @note A point is [x, y]. null stands for the point at infinity, the zero of this arithmetic.
const P = 17, A = 2, N = 19 // @note The clock of 17 hours, the 2 in the curve's equation, and the order: 19 hops from G bring you back to zero.
const G: Point = [5, 1]
const md = (a: number, m: number) => ((a % m) + m) % m // @note JavaScript keeps the minus sign on a negative remainder, so add m and take it again.
const sha256 = (data: number[]) => [...createHash("sha256").update(Uint8Array.from(data)).digest()]
const bytesOf = (text: string) => [...new TextEncoder().encode(text)]

// @step curve
function inverse(a: number, m: number): number {
  for (let x = 1; x < m; x++) if (md(a * x, m) === 1) return x // @note Try every number until one multiplies with a to give 1 on the clock. Fine for 17 and 19, hopeless for 256 bits.
  throw new Error("no inverse")
}

function add(p: Point, q: Point): Point {
  if (p === null) return q
  if (q === null) return p
  const [x1, y1] = p, [x2, y2] = q
  if (x1 === x2 && md(y1 + y2, P) === 0) return null
  const slope = x1 === x2 && y1 === y2 ? md((3 * x1 * x1 + A) * inverse(md(2 * y1, P), P), P) : md((y2 - y1) * inverse(md(x2 - x1, P), P), P)
  const x3 = md(slope * slope - x1 - x2, P)
  return [x3, md(slope * (x1 - x3) - y1, P)]
}

function multiply(k: number, p: Point): Point {
  let result: Point = null
  for (const bit of k.toString(2)) { // @note Double and add, from the top bit of k.
    result = add(result, result)
    if (bit === "1") result = add(result, p)
  }
  return result
}
// @end

// @step certs
// A certificate is its fields plus a signature (R, s) made by its issuer.
type Cert = { subject: string; names: string[]; key: [number, number]; issuer: string; start: string; end: string; ca: boolean; pathLen: number | null; sig: { R: [number, number]; s: number } }
const cert = (subject: string, names: string[], key: [number, number], issuer: string, start: string, end: string, ca: boolean, pathLen: number | null, R: [number, number], s: number): Cert =>
  ({ subject, names, key, issuer, start, end, ca, pathLen, sig: { R, s } })

const root = cert("Example Root CA", [], [13, 10], "Example Root CA", "2025-01-01", "2045-01-01", true, null, [16, 13], 6)
const issuing = cert("Example Issuing CA", [], [0, 6], "Example Root CA", "2025-06-01", "2035-06-01", true, 0, [3, 1], 15)
const bank = cert("bank.example", ["bank.example", "www.bank.example"], [16, 4], "Example Issuing CA", "2026-12-10", "2027-03-10", false, null, [13, 10], 18)
const mallory = cert("Mallory Root CA", [], [3, 1], "Mallory Root CA", "2025-01-01", "2045-01-01", true, null, [9, 16], 18)
const forged = cert("shop.example", ["shop.example"], [3, 1], "bank.example", "2026-12-10", "2027-03-10", false, null, [9, 1], 3)

function tbs(c: Cert): string { // @note "To be signed": every field as one text, in a fixed order. Whatever is not in this text is not protected.
  return [
    `subject=${c.subject}`,
    `names=${c.names.join(",")}`,
    `key=${c.key[0]},${c.key[1]}`,
    `issuer=${c.issuer}`,
    `from=${c.start}`,
    `to=${c.end}`,
    `ca=${c.ca}`,
    `pathLen=${c.pathLen ?? "none"}`,
  ].join("\n")
}
// @end

// @step signature
function fold(digest: number[], m: number): number {
  let acc = 0
  for (const byte of digest) acc = (acc * 256 + byte) % m // @note Reads the 32 hash bytes as one big number and keeps it on a clock of m.
  return acc
}

function signedBy(c: Cert, issuer: Cert): boolean {
  const { R, s } = c.sig
  const Q = issuer.key // @note The check uses the issuer's public key, taken from the issuer's own certificate.
  const e = fold(sha256([...R, ...Q, ...bytesOf(tbs(c))]), N) // @note The same challenge as the last lesson, but the message is the certificate's text.
  const left = multiply(s, G), right = add(R, multiply(e, Q))
  return s >= 0 && s < N && left !== null && right !== null && left[0] === right[0] && left[1] === right[1] // @note s times G equals R plus e times Q, or the signature is refused.
}
// @end

// @step names
function hostMatches(pattern: string, host: string): boolean {
  const p = pattern.toLowerCase().split("."), h = host.toLowerCase().split(".")
  if (p.length !== h.length || p.includes("") || h.includes("")) return false // @note A wildcard stands for exactly one label, so the lengths must agree, and no label may be empty.
  return p.every((a, i) => (i === 0 && a === "*") || a === h[i]) // @note Only the whole leftmost label can be a star.
}
// @end

// @step chain
// chain[0] is the leaf, then the intermediates the server sent. Returns "ok" or the name of the first check that failed.
function check(chain: Cert[], host: string, today: string, store: Cert[]): string {
  if (!chain[0].names.some((n) => hostMatches(n, host))) return "name"
  const anchor = store.find((r) => r.subject === chain[chain.length - 1].issuer) // @note The root is not sent. Look it up in the store by the name the last certificate gives as its issuer.
  const path = anchor ? [...chain, anchor] : chain
  for (let i = 0; i < path.length; i++) {
    const c = path[i]
    if (!(c.start <= today && today <= c.end)) return "dates" // @note Dates in YYYY-MM-DD order compare correctly as text. Both ends are inclusive.
    if (i + 1 === path.length) break
    const up = path[i + 1]
    if (c.issuer !== up.subject) return "issuer"
    if (!signedBy(c, up)) return "signature"
    if (!up.ca) return "ca" // @note Without this line, anyone with a certificate could issue certificates.
    if (up.pathLen !== null && i > up.pathLen) return "pathLen" // @note i is how many CA certificates sit between the issuer and the leaf.
  }
  return anchor ? "ok" : "trust"
}
// @end

// @step demo
const TODAY = "2026-12-21"
const sent = [bank, issuing]
const cases: [string, Cert[], string, string, Cert[]][] = [
  ["bank.example on 2026-12-21", sent, "bank.example", TODAY, [root]],
  ["wrong name (evil.example)", sent, "evil.example", TODAY, [root]],
  ["expired (2027-03-11)", sent, "bank.example", "2027-03-11", [root]],
  ["unknown root (Mallory Root CA)", sent, "bank.example", TODAY, [mallory]],
  ["edited end date", [{ ...bank, end: "2040-01-01" }, issuing], "bank.example", TODAY, [root]], // @note One field changed after signing. The signature covers it, so the check fails.
  ["leaf used as CA (shop.example)", [forged, bank, issuing], "shop.example", TODAY, [root]], // @note shop.example's certificate was signed by the bank's leaf key. The signature is genuine, and the CA flag still stops it.
]
for (const [label, chain, host, today, store] of cases) {
  const verdict = check(chain, host, today, store)
  console.log(`${label.padEnd(32)}: ${verdict === "ok" ? "accepted" : "rejected: " + verdict}`)
}
// @end
