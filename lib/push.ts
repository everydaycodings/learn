// Codes sent to a phone (SMS, voice, email) and push approval. Every number the lesson shows comes from here.
// SHA-256 (FIPS 180-4) and HMAC (RFC 2104) are written out so the figures can run in the browser; push.check.ts compares them with node:crypto and RFC 4231.
export type Bytes = number[]

export const toHex = (b: Bytes) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
export const fromHex = (h: string): Bytes => (h.match(/../g) ?? []).map((x) => parseInt(x, 16))
export const fromText = (s: string): Bytes => Array.from(new TextEncoder().encode(s))

const K256 = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]
const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0

export function sha256(msg: Bytes): Bytes {
  const bytes = [...msg, 0x80]
  while (bytes.length % 64 !== 56) bytes.push(0)
  const bits = msg.length * 8
  for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bits / 2 ** (8 * i)) & 255)
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
  for (let o = 0; o < bytes.length; o += 64) {
    const w: number[] = []
    for (let t = 0; t < 16; t++) w.push(((bytes[o + 4 * t] << 24) | (bytes[o + 4 * t + 1] << 16) | (bytes[o + 4 * t + 2] << 8) | bytes[o + 4 * t + 3]) >>> 0)
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3)
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10)
      w.push((w[t - 16] + s0 + w[t - 7] + s1) >>> 0)
    }
    let [a, b, c, d, e, f, g, hh] = h
    for (let t = 0; t < 64; t++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K256[t] + w[t]) >>> 0
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0
    }
    ;[a, b, c, d, e, f, g, hh].forEach((v, i) => (h[i] = (h[i] + v) >>> 0))
  }
  return h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
}

export function hmacSha256(key: Bytes, msg: Bytes): Bytes {
  let k = key.length > 64 ? sha256(key) : key
  k = k.concat(new Array(64 - k.length).fill(0))
  const inner = sha256([...k.map((x) => x ^ 0x36), ...msg])
  return sha256([...k.map((x) => x ^ 0x5c), ...inner])
}

// --- Part 1: a six-digit code sent by text ---------------------------------------------------------------
export const DIGITS = 6
export const MOD = 10 ** DIGITS
export const TTL = 300 // seconds a code lives (NIST SP 800-63B-4 allows at most 10 minutes)
export const TRIES = 3 // wrong answers allowed per code
export const GAP = 30 // seconds between two sends
export const PER_HOUR = 3 // sends allowed in any hour
export const LIMIT32 = Math.floor(2 ** 32 / MOD) * MOD // 4,294,000,000: below this every code is equally likely
export const SERVER_KEY = fromHex("9f2c61d0a47be83512c7e0f94a1d6b38e5027fc3b8a94d160e75c2a3f1b08d47")

/** Secret stored for a code: a keyed hash, so a stolen database does not list live codes. */
export const hashCode = (user: string, code: string) => toHex(hmacSha256(SERVER_KEY, fromText(`${user}:${code}`)))

/** How many of `values` equally likely inputs land on `code` after `% mod`. The first (values % mod) codes get one extra. */
export const chances = (values: number, mod: number, code: number) => Math.floor(values / mod) + (code < values % mod ? 1 : 0)

/** Six digits from random bytes without bias: four bytes make a number, numbers at or above LIMIT32 are thrown away. */
export function unbiasedCode(bytes: Bytes): string | null {
  for (let i = 0; i + 4 <= bytes.length; i += 4) {
    const v = bytes[i] * 2 ** 24 + bytes[i + 1] * 2 ** 16 + bytes[i + 2] * 2 ** 8 + bytes[i + 3]
    if (v < LIMIT32) return String(v % MOD).padStart(DIGITS, "0")
  }
  return null
}

export const isExpired = (now: number, expires: number) => now >= expires

export type Rec = { hash: string; expires: number; triesLeft: number; used: boolean }
export type Acct = { user: string; sends: number[]; rec: Rec | null }
export const newAcct = (user: string): Acct => ({ user, sends: [], rec: null })

export function canSend(sends: number[], now: number): "ok" | "too-soon" | "limit" {
  if (sends.length && now - sends[sends.length - 1] < GAP) return "too-soon"
  if (sends.filter((t) => now - t < 3600).length >= PER_HOUR) return "limit"
  return "ok"
}

/** Make a code and store its hash. Returns the code only so it can be handed to the SMS provider. */
export function issue(a: Acct, now: number, bytes: Bytes): { result: string; code?: string } {
  const gate = canSend(a.sends, now)
  if (gate !== "ok") return { result: gate }
  const code = unbiasedCode(bytes)
  if (code === null) return { result: "need-more-bytes" }
  a.sends.push(now)
  a.rec = { hash: hashCode(a.user, code), expires: now + TTL, triesLeft: TRIES, used: false }
  return { result: "sent", code }
}

const same = (x: string, y: string) => x.length === y.length && x.split("").reduce((d, c, i) => d | (c.charCodeAt(0) ^ y.charCodeAt(i)), 0) === 0

export type Verdict = "empty" | "no-code" | "used" | "expired" | "too-many-tries" | "wrong" | "accepted"
export function check(a: Acct, typed: string, now: number): Verdict {
  const r = a.rec
  if (typed.trim() === "") return "empty"
  if (r === null) return "no-code"
  if (r.used) return "used"
  if (isExpired(now, r.expires)) return "expired"
  if (r.triesLeft <= 0) return "too-many-tries"
  if (same(hashCode(a.user, typed.trim()), r.hash)) { r.used = true; return "accepted" }
  r.triesLeft--
  return "wrong"
}

/** Chance that someone who guesses blindly gets one code right, with `tries` guesses per code and `sends` codes. */
export const guessChance = (tries: number, sends: number) => (tries * sends) / MOD

// --- Part 2: push approval -----------------------------------------------------------------------------------
export const PROMPT_TTL = 60
export const PROMPT_GAP = 30
export const ALICE_GUESS = 42
export const NUMBER_BYTES = [37, 150, 88, 121, 9, 64, 173, 52, 110, 29, 143, 76] // one fixed byte per prompt
export const NUMBERS = 90 // two-digit numbers 10 to 99

/** A number from 10 to 99 from one random byte: bytes at or above 180 are thrown away so every number is equally likely. */
export const pickNumber = (b: number): number | null => (b < Math.floor(256 / NUMBERS) * NUMBERS ? 10 + (b % NUMBERS) : null)

export type Prompt = { id: number; number: number; sentAt: number; status: "pending" | "approved" | "denied" | "reported" }
export type Login = { prompts: Prompt[]; sent: number; locked: boolean }
export const newLogin = (): Login => ({ prompts: [], sent: 0, locked: false })

export function sendPrompt(l: Login, now: number, byte: number, limit: number): { result: string; prompt?: Prompt } {
  if (l.locked) return { result: "locked" }
  if (limit > 0 && l.sent >= limit) return { result: "limited" }
  const number = pickNumber(byte)
  if (number === null) return { result: "need-another-byte" }
  const prompt: Prompt = { id: l.prompts.length + 1, number, sentAt: now, status: "pending" }
  l.prompts.push(prompt)
  l.sent++
  return { result: "sent", prompt }
}

export function respond(l: Login, p: Prompt, action: "approve" | "deny" | "report", typed: number | null, now: number, matching: boolean): string {
  if (p.status !== "pending") return "used"
  if (now - p.sentAt > PROMPT_TTL) { p.status = "denied"; return "expired" }
  if (action === "report") { p.status = "reported"; l.locked = true; return "reported" }
  if (action === "deny") { p.status = "denied"; return "denied" }
  if (matching && typed !== p.number) { p.status = "denied"; return "wrong-number" }
  p.status = "approved"
  l.sent = 0
  return "approved"
}

export type BombOpts = { matching: boolean; limit: number; tapOn: number; relay: boolean }
export type BombRun = { lines: string[]; outcome: "in" | "blocked" | "out"; prompts: number; seconds: number }
export const BOMB_MAX = NUMBER_BYTES.length

/** The attacker has alice's password and logs in again and again. Alice taps approve on prompt `tapOn` and ignores the rest. */
export function bomb(o: BombOpts): BombRun {
  const l = newLogin()
  const lines: string[] = []
  for (let n = 1; n <= BOMB_MAX; n++) {
    const now = (n - 1) * PROMPT_GAP
    const s = sendPrompt(l, now, NUMBER_BYTES[n - 1], o.limit)
    if (s.result !== "sent") {
      lines.push(`Prompt ${n} is not sent: the limit of ${o.limit} prompts is reached. Alice's phone stays quiet.`)
      return { lines, outcome: "blocked", prompts: n - 1, seconds: now }
    }
    const p = s.prompt!
    if (n !== o.tapOn) {
      lines.push(`Prompt ${n} at ${now} s${o.matching ? ` (the login screen shows ${p.number})` : ""}: alice does not answer.`)
      continue
    }
    const typed = o.matching ? (o.relay ? p.number : ALICE_GUESS) : null
    const r = respond(l, p, "approve", typed, now + 5, o.matching)
    if (r === "approved") {
      lines.push(`Prompt ${n} at ${now} s: alice taps approve${o.matching ? ` and types ${typed}, the number the fake page showed her` : ""}. The attacker is signed in.`)
      return { lines, outcome: "in", prompts: n, seconds: now }
    }
    lines.push(`Prompt ${n} at ${now} s (the login screen shows ${p.number}): alice taps approve and is asked for the number. She does not have it and types ${typed}. Refused.`)
  }
  return { lines, outcome: "out", prompts: BOMB_MAX, seconds: (BOMB_MAX - 1) * PROMPT_GAP }
}
