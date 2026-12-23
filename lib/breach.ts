// Checking a new password against breaches without sending it: SHA-1, a 5-character prefix, a range reply, a local compare.
// Everything here is pure TypeScript so the figures can run it in the browser. SHA-1 is checked in breach.check.ts against
// FIPS 180 / RFC 3174 vectors and against node:crypto. Nothing here calls a network: the "service" is a fixed sample.

export type Bytes = Uint8Array

// --- SHA-1 (FIPS 180-4, section 6.1; the same function as RFC 3174) -------------------------------------------------
const rol = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0

export function sha1Bytes(msg: Bytes): Bytes {
  const bitLen = msg.length * 8
  const padded = new Uint8Array(((msg.length + 8) >> 6 << 6) + 64) // room for the 0x80 marker and the 8-byte length
  padded.set(msg)
  padded[msg.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 8, Math.floor(bitLen / 2 ** 32))
  view.setUint32(padded.length - 4, bitLen >>> 0)
  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0
  const w = new Uint32Array(80)
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4)
    for (let i = 16; i < 80; i++) w[i] = rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1)
    let a = h0, b = h1, c = h2, d = h3, e = h4
    for (let i = 0; i < 80; i++) {
      let f: number, k: number
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999 }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1 }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc }
      else { f = b ^ c ^ d; k = 0xca62c1d6 }
      const t = (rol(a, 5) + (f >>> 0) + e + k + w[i]) >>> 0
      e = d; d = c; c = rol(b, 30); b = a; a = t
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0
  }
  const out = new Uint8Array(20)
  const ov = new DataView(out.buffer)
  ;[h0, h1, h2, h3, h4].forEach((h, i) => ov.setUint32(i * 4, h))
  return out
}

const utf8 = (s: string) => new TextEncoder().encode(s)
const toHex = (b: Bytes) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")

/** The 40 characters the service understands: SHA-1 of the password as UTF-8, in upper-case hex. */
export const sha1Hex = (password: string) => toHex(sha1Bytes(utf8(password))).toUpperCase()

// --- the query ----------------------------------------------------------------------------------------------------
export const PREFIX_LEN = 5
/** The part that leaves the machine, and the part that stays. */
export function splitHash(hash: string, n = PREFIX_LEN): { prefix: string; suffix: string } {
  const h = hash.toUpperCase()
  return { prefix: h.slice(0, n), suffix: h.slice(n) }
}
/** How many different prefixes of n hex characters exist: 16 to the n. */
export const bucketCount = (n: number) => 16 ** n
export const REAL_CORPUS = 800_000_000 // a round number for "hundreds of millions"; the real count changes as passwords are added
/** Average number of hashes sharing one prefix, for a corpus of the given size. */
export const perBucket = (corpus: number, n: number) => corpus / bucketCount(n)

// --- the reply ----------------------------------------------------------------------------------------------------
export type Row = { suffix: string; count: number }
/** Reads "SUFFIX:count" lines (CRLF or LF). Blank or broken lines are skipped; a repeated suffix keeps its first row. */
export function parseRange(body: string): Row[] {
  const rows: Row[] = []
  const seen = new Set<string>()
  for (const line of body.split(/\r?\n/)) {
    const m = /^([0-9A-Fa-f]{35}):(\d{1,15})$/.exec(line.trim())
    if (!m) continue
    const suffix = m[1].toUpperCase()
    if (seen.has(suffix)) continue
    seen.add(suffix)
    rows.push({ suffix, count: Number(m[2]) })
  }
  return rows
}
/** How many times the suffix is in the reply. Padding rows say 0, so they never count as a match. */
export const countIn = (body: string, suffix: string) => parseRange(body).find((r) => r.suffix === suffix.toUpperCase())?.count ?? 0
/** Is this password in the reply for its own prefix? */
export const isBreached = (password: string, body: string, min = 1) => countIn(body, splitHash(sha1Hex(password)).suffix) >= min

// --- the sample service: fixed, invented counts, made for this lesson ----------------------------------------------------
/** Passwords the sample service knows, with invented counts. The hashes are real; the counts are not data. */
export const SAMPLE: { password: string; count: number }[] = [
  { password: "password", count: 9_800_000 },
  { password: "123456", count: 7_300_000 },
  { password: "qwerty", count: 3_900_000 },
  { password: "letmein", count: 1_200_000 },
  { password: "iloveyou", count: 880_000 },
  { password: "correct horse battery staple", count: 4_200 },
  { password: "sunshine1234567", count: 310 },
  { password: "P@ssw0rd2024!!!", count: 57 },
]
export const FILLER_ROWS = 7 // other hashes in a sample bucket. The real ones hold hundreds; seven keep the figure readable.
const fillerSuffix = (prefix: string, i: number) => sha1Hex(`filler:${prefix}:${i}`).slice(PREFIX_LEN)
const fillerCount = (prefix: string, i: number) => 1 + (parseInt(sha1Hex(`count:${prefix}:${i}`).slice(0, 6), 16) % 400)

/** The sample reply for a prefix: its known passwords, seven made-up neighbours, sorted by suffix. */
export function sampleRows(prefix: string): Row[] {
  const p = prefix.toUpperCase()
  const rows: Row[] = Array.from({ length: FILLER_ROWS }, (_, i) => ({ suffix: fillerSuffix(p, i), count: fillerCount(p, i) }))
  for (const s of SAMPLE) {
    const h = splitHash(sha1Hex(s.password), p.length)
    if (h.prefix === p) rows.push({ suffix: h.suffix, count: s.count })
  }
  return rows.sort((a, b) => (a.suffix < b.suffix ? -1 : 1))
}
export const rowsToBody = (rows: Row[]) => rows.map((r) => `${r.suffix}:${r.count}`).join("\r\n")
export const sampleBody = (prefix: string) => rowsToBody(sampleRows(prefix))

/** What padding does: the service adds rows with count 0 until the reply has a random length of 800 to 1,000 rows (its docs). */
export const PAD_MIN = 800
export const PAD_SPAN = 200
export const paddedLength = (seed: string) => PAD_MIN + (parseInt(sha1Hex(`pad:${seed}`).slice(0, 6), 16) % (PAD_SPAN + 1))
export function padRows(rows: Row[], seed: string, n = PREFIX_LEN): Row[] {
  const out = [...rows]
  for (let i = 0; out.length < paddedLength(seed); i++) out.push({ suffix: sha1Hex(`padding:${seed}:${i}`).slice(n), count: 0 })
  return out
}
/** Bytes in a reply, one line per row: the suffix, a colon, the count's digits, a line break. */
export const rowBytes = (r: Row) => r.suffix.length + 1 + String(r.count).length + 1
export const bodyBytes = (rows: Row[]) => rows.reduce((n, r) => n + rowBytes(r), 0)

// --- deciding ----------------------------------------------------------------------------------------------------
export type Event = "signup" | "login"
/** What to do given a count from the range check. null means the check could not be made (service down, slow, or bad reply). */
export function action(event: Event, count: number | null, privileged = false): string {
  if (count === null) return privileged && event === "signup" ? "refuse for now: check unavailable" : event === "signup" ? "accept, check again later" : "sign in"
  if (count > 0) return event === "signup" ? "refuse: choose another" : "sign in, then ask for a new password"
  return event === "signup" ? "accept" : "sign in"
}

// --- the local blocklist and normalising -------------------------------------------------------------------------------
export const LOCAL_LIST = ["password", "123456", "qwerty", "letmein", "iloveyou", "admin", "welcome"]
export const MIN_LEN = 15
export const MAX_LEN = 128
/** Unicode NFC (what NIST SP 800-63B-4 names), so the same typing is the same bytes. The range query uses exactly this text. */
export const normalize = (password: string) => password.normalize("NFC")
/** For the local list only: lower-case, then also without trailing digits and symbols, so Password123! meets "password". */
export function localKeys(password: string): string[] {
  const low = normalize(password).toLowerCase()
  return [low, low.replace(/[^a-z]+$/, "")]
}
/** The words a site adds to its own list: the service name and the user's name. NIST: "context-specific words". */
export const contextWords = (username: string, service: string) => [username, service, `${username}@${service}`].map((s) => s.toLowerCase())
/** Why the local list refuses this password, or "" if it does not. */
export function localHit(password: string, context: string[] = []): string {
  const list = [...LOCAL_LIST, ...context]
  for (const k of localKeys(password)) if (k && list.includes(k)) return `local list: ${k}`
  return ""
}

/** The whole sign-up screen: length, local list, then the range reply (null when the service did not answer). */
export function screen(password: string, context: string[], reply: string | null, privileged = false): { verdict: string; why: string } {
  const p = normalize(password)
  const n = [...p].length
  if (n < MIN_LEN) return { verdict: "refuse", why: `too short: ${n} of at least ${MIN_LEN}` }
  if (n > MAX_LEN) return { verdict: "refuse", why: `too long: ${n} of at most ${MAX_LEN}` }
  const hit = localHit(p, context)
  if (hit) return { verdict: "refuse", why: hit }
  const count = reply === null ? null : countIn(reply, splitHash(sha1Hex(p)).suffix)
  const verdict = action("signup", count, privileged)
  return { verdict, why: count === null ? "range check unavailable" : count > 0 ? `seen ${count.toLocaleString("en-US")} times in breaches` : "not in the reply" }
}

// --- the practice corpus for the break-it lab: 200,000 made-up passwords, a scale model --------------------------------------
export const CORPUS_SIZE = 200_000
const WORDS = ["sunshine", "dragon", "monkey", "football", "shadow", "master", "baseball", "princess", "welcome", "login", "flower", "hello", "freedom", "whatever", "trustno", "ninja", "azerty", "starwars", "summer", "cookie", "banana", "cheese", "pepper", "soccer", "hunter", "ranger", "tigger", "buster", "batman", "orange", "purple", "silver", "guitar", "mustang", "jordan", "harley", "matrix", "yankees", "dallas", "maggie"]
export const corpusWord = (i: number) => `${WORDS[i % WORDS.length]}${Math.floor(i / WORDS.length)}`
/** SHA-1 of every corpus word, in upper-case hex. 200,000 hashes take about a second, so callers do this once. */
export const corpusHashes = (size = CORPUS_SIZE): string[] => Array.from({ length: size }, (_, i) => sha1Hex(corpusWord(i)))
/** Bucket hashes by their first n hex characters. Returns prefix -> rows, with made-up counts of one to five digits (so reply sizes vary). */
export function bucketsOf(hashes: string[], n: number): Map<string, Row[]> {
  const map = new Map<string, Row[]>()
  hashes.forEach((h, i) => {
    const { prefix, suffix } = splitHash(h, n)
    const row = { suffix, count: 1 + (Math.imul(i, 2654435761) >>> 0) % 10 ** (1 + (i % 5)) }
    const list = map.get(prefix)
    if (list) list.push(row)
    else map.set(prefix, [row])
  })
  return map
}
export const bucketize = (size: number, n: number) => bucketsOf(corpusHashes(size), n)
/** What a watcher of the connection can count without opening the encrypted reply: its size. */
export function sizeSet(buckets: Map<string, Row[]>, bytes: number): number {
  let k = 0
  for (const rows of buckets.values()) if (bodyBytes(rows) === bytes) k++
  return k
}
/** How many buckets could have produced a reply of this many bytes. Padded: any bucket whose real reply is not bigger. */
export function fitSet(buckets: Map<string, Row[]>, bytes: number, padded: boolean): number {
  let k = 0
  for (const rows of buckets.values()) if (padded ? bodyBytes(rows) <= bytes : bodyBytes(rows) === bytes) k++
  return k
}
