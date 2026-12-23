function sha256(msg: number[]): number[] {
  const primes: number[] = []
  for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n)
  const frac = (x: number) => Math.floor((x - Math.floor(x)) * 2 ** 32) >>> 0
  const K = primes.map((p) => frac(Math.cbrt(p)))
  let h = primes.slice(0, 8).map((p) => frac(Math.sqrt(p)))
  const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0
  const bytes = [...msg, 0x80]
  while (bytes.length % 64 !== 56) bytes.push(0)
  const bits = msg.length * 8
  for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bits / 2 ** (8 * i)) & 255)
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
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) >>> 0
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0
    }
    h = [a, b, c, d, e, f, g, hh].map((x, i) => (x + h[i]) >>> 0)
  }
  return h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
}

function hmacSha256(key: number[], msg: number[]): number[] {
  let k = key.length > 64 ? sha256(key) : key
  k = k.concat(new Array(64 - k.length).fill(0))
  return sha256([...k.map((x) => x ^ 0x5c), ...sha256([...k.map((x) => x ^ 0x36), ...msg])])
}

function toBytes(text: string): number[] {
  return Array.from(new TextEncoder().encode(text))
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

function b64url(bytes: number[]): string {
  let out = ""
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    for (let k = 0; k < Math.min(4, bytes.length - i + 1); k++) out += ALPHABET[(n >> (18 - 6 * k)) & 63]
  }
  return out
}

function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// A part of a token as an object, or null when it is not strict base64url holding a JSON object.
function decodePart(part: string): Record<string, unknown> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(part) || part.length % 4 === 1) return null
  const std = part.replace(/-/g, "+").replace(/_/g, "/")
  const bin = atob(std + "=".repeat((4 - (std.length % 4)) % 4))
  const bytes = Array.from(bin, (c) => c.charCodeAt(0))
  if (b64url(bytes) !== part) return null
  try { const v: unknown = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes))); return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null } catch { return null }
}

// The signature text for "header.payload": base64url of its HMAC-SHA-256.
function signatureOf(input: string, key: string): string {
  return b64url(hmacSha256(toBytes(key), toBytes(input)))
}

// You wrote this one in the last exercise.
function checkClaims(exp: unknown, aud: unknown, now: number, want: string): string {
  if (typeof exp !== "number" || !Number.isInteger(exp)) return "bad exp"
  if (now >= exp) return "expired"
  if (aud !== want) return "wrong audience"
  return "ok"
}
