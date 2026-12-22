// One-time codes: HOTP (RFC 4226) and TOTP (RFC 6238). Every number the lesson shows comes from here.
// SHA-1 and HMAC are written out so the figures can call them in the browser. Checked against the RFC vectors in totp.check.ts.
export type Bytes = number[]

export const toHex = (b: Bytes) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
export const fromHex = (h: string): Bytes => (h.match(/../g) ?? []).map((x) => parseInt(x, 16))
export const fromText = (s: string): Bytes => Array.from(new TextEncoder().encode(s))

// --- SHA-1 (FIPS 180-4) and HMAC (RFC 2104) -----------------------------------------------------------------
const rotl = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0

export function sha1(msg: Bytes): Bytes {
  const bytes = [...msg, 0x80]
  while (bytes.length % 64 !== 56) bytes.push(0)
  const bits = msg.length * 8
  for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bits / 2 ** (8 * i)) & 255)
  let h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]
  for (let o = 0; o < bytes.length; o += 64) {
    const w: number[] = []
    for (let t = 0; t < 16; t++) w.push(((bytes[o + 4 * t] << 24) | (bytes[o + 4 * t + 1] << 16) | (bytes[o + 4 * t + 2] << 8) | bytes[o + 4 * t + 3]) >>> 0)
    for (let t = 16; t < 80; t++) w.push(rotl(w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16], 1))
    let [a, b, c, d, e] = h
    for (let t = 0; t < 80; t++) {
      const [f, k] =
        t < 20 ? [(b & c) | (~b & d), 0x5a827999] : t < 40 ? [b ^ c ^ d, 0x6ed9eba1] : t < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6]
      const tmp = (rotl(a, 5) + (f >>> 0) + e + k + w[t]) >>> 0
      e = d; d = c; c = rotl(b, 30); b = a; a = tmp
    }
    h = [(h[0] + a) >>> 0, (h[1] + b) >>> 0, (h[2] + c) >>> 0, (h[3] + d) >>> 0, (h[4] + e) >>> 0]
  }
  return h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
}

export function hmacSha1(key: Bytes, msg: Bytes): Bytes {
  let k = key.length > 64 ? sha1(key) : key
  k = k.concat(new Array(64 - k.length).fill(0))
  const inner = sha1([...k.map((x) => x ^ 0x36), ...msg])
  return sha1([...k.map((x) => x ^ 0x5c), ...inner])
}

// --- HOTP and TOTP ---------------------------------------------------------------------------------------------
export const PERIOD = 30 // RFC 6238 time step X, in seconds; the RFC suggests 30 as the default

// The counter as 8 bytes, most significant first. Arithmetic, not bit shifts: JavaScript shifts are 32 bits wide.
export function counterBytes(counter: number): Bytes {
  const out: Bytes = []
  let c = counter
  for (let i = 0; i < 8; i++) { out.unshift(c % 256); c = Math.floor(c / 256) }
  return out
}

// RFC 4226 section 5.3: the low 4 bits of the last byte choose where to read; four bytes from there, top bit cleared.
export function truncate(digest: Bytes) {
  const offset = digest[digest.length - 1] & 0x0f
  const four = digest.slice(offset, offset + 4)
  const value = (((four[0] & 0x7f) << 24) | (four[1] << 16) | (four[2] << 8) | four[3]) >>> 0
  return { offset, four, value }
}

export function hotpTrace(key: Bytes, counter: number, digits = 6) {
  const msg = counterBytes(counter)
  const digest = hmacSha1(key, msg)
  const t = truncate(digest)
  const code = String(t.value % 10 ** digits).padStart(digits, "0")
  return { msg, digest, ...t, code }
}
export const hotp = (key: Bytes, counter: number, digits = 6): string => hotpTrace(key, counter, digits).code

export const timeStep = (unix: number, period = PERIOD): number => Math.floor(unix / period)
export const totp = (key: Bytes, unix: number, digits = 6, period = PERIOD): string => hotp(key, timeStep(unix, period), digits)

// --- base32 (RFC 4648 section 6) ----------------------------------------------------------------------------------
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
export function base32Encode(b: Bytes, pad = true): string {
  let bits = ""
  for (const x of b) bits += x.toString(2).padStart(8, "0")
  let out = ""
  for (let i = 0; i < bits.length; i += 5) out += ALPHA[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)]
  while (pad && out.length % 8) out += "="
  return out
}
// Apps show secrets in groups and in either case, so spaces, dashes and lower case are accepted. Padding is optional.
export function base32Decode(s: string): Bytes {
  const clean = s.toUpperCase().replace(/[\s-]/g, "").replace(/=+$/, "")
  let bits = ""
  for (const ch of clean) {
    const v = ALPHA.indexOf(ch)
    if (v < 0) throw new Error(`not a base32 character: ${ch}`)
    bits += v.toString(2).padStart(5, "0")
  }
  const out: Bytes = []
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2))
  return out
}

// --- the running example: alice at example.com ------------------------------------------------------------------
export const ALICE_KEY: Bytes = fromHex("3a9c5e71b04d82f6c1e7a09b5d3f2468ace01357") // 20 bytes, the size of a SHA-1 output (RFC 4226 section 4)
export const ALICE_SECRET = base32Encode(ALICE_KEY, false)
export const NOW = 1700000000 // 20 seconds into step 56666666, so 10 seconds remain
export const ISSUER = "example.com"
export const ACCOUNT = "alice@example.com"
export const otpauthUri = (secret = ALICE_SECRET, issuer = ISSUER, account = ACCOUNT) =>
  `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`

// --- verifying ------------------------------------------------------------------------------------------------------
export const sameText = (a: string, b: string): boolean => {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export type Verdict = { result: "accepted" | "replay" | "wrong"; step: number }
// Try every step from now-window to now+window. A match at or below lastStep is a code already used (or older than one that was).
export function verify(key: Bytes, code: string, now: number, lastStep: number, window = 1, digits = 6): Verdict {
  const here = timeStep(now)
  let replay = -1
  for (let s = here - window; s <= here + window; s++) {
    if (!sameText(hotp(key, s, digits), code)) continue
    if (s > lastStep) return { result: "accepted", step: s }
    replay = s
  }
  return replay >= 0 ? { result: "replay", step: replay } : { result: "wrong", step: -1 }
}

// --- guessing --------------------------------------------------------------------------------------------------------
export const codeSpace = (digits = 6) => 10 ** digits
export const validCodes = (window = 1) => 2 * window + 1 // distinct codes the server accepts at one moment
export const chanceAfter = (attempts: number, window = 1, digits = 6) => Math.min(1, (attempts * validCodes(window)) / codeSpace(digits))

// An attacker who knows the password and counts upward from 000000, against an account that locks after `limit` wrong codes (0 = no limit).
export function bruteForce(key: Bytes, now: number, limit: number, window = 1) {
  let attempts = 0, fails = 0
  for (let g = 0; g < codeSpace(); g++) {
    const code = String(g).padStart(6, "0")
    attempts++
    if (verify(key, code, now, -1, window).result === "accepted") return { attempts, success: true, locked: false }
    fails++
    if (limit > 0 && fails >= limit) return { attempts, success: false, locked: true }
  }
  return { attempts, success: false, locked: false }
}

// --- real-time phishing relay (a model of the lab) ---------------------------------------------------------------------
export type Relay = { lines: string[]; inside: boolean }
export function relay(mode: "totp" | "passkey", delay: number, window = 1): Relay {
  const typed = totp(ALICE_KEY, NOW)
  const lines = [`alice opens examp1e.com (a copy of the login page) and types her password and ${mode === "totp" ? `the code ${typed}` : "touches her security key"}.`]
  if (mode === "passkey") {
    lines.push("Her key signs the challenge together with the site it sees: examp1e.com. It would not sign for a site it has no passkey for.")
    lines.push("The attacker has nothing a real example.com would accept.")
    return { lines, inside: false }
  }
  const v = verify(ALICE_KEY, typed, NOW + delay, timeStep(NOW) - 1, window)
  lines.push(`The page forwards both to example.com ${delay} seconds later. The server's clock is in step ${timeStep(NOW + delay)}; the code is from step ${timeStep(NOW)}.`)
  lines.push(v.result === "accepted" ? "example.com accepts: the code is inside the window." : "example.com refuses: the code is too old.")
  return { lines, inside: v.result === "accepted" }
}
// The longest delay (seconds) after which the relay still works, found by running verify.
export function relayDeadline(window: number): number {
  let d = 0
  while (relay("totp", d + 1, window).inside) d++
  return d
}
