// Given to you: decide(rows, cookie, now), the function you just wrote, and parseCookie(value) which returns [selector, validator] or null, sha256Hex(text) is the SHA-256 as 64 hex characters, and same(a, b) compares two strings in constant time.
function sha256(msg: number[]): number[] {
  const primes: number[] = []
  for (let c = 2; primes.length < 64; c++) if (primes.every((p) => c % p)) primes.push(c)
  const K = primes.map((p) => Math.floor((Math.cbrt(p) % 1) * 2 ** 32))
  const h = primes.slice(0, 8).map((p) => Math.floor((Math.sqrt(p) % 1) * 2 ** 32) | 0)
  const bytes = [...msg, 0x80]
  while (bytes.length % 64 !== 56) bytes.push(0)
  const bits = msg.length * 8
  for (let i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (bits >>> (8 * i)) & 255)
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n))
  for (let o = 0; o < bytes.length; o += 64) {
    const w: number[] = []
    for (let t = 0; t < 64; t++) {
      if (t < 16) w.push((bytes[o + 4 * t] << 24) | (bytes[o + 4 * t + 1] << 16) | (bytes[o + 4 * t + 2] << 8) | bytes[o + 4 * t + 3])
      else {
        const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3)
        const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10)
        w.push((w[t - 16] + s0 + w[t - 7] + s1) | 0)
      }
    }
    let [a, b, c, d, e, f, g, k] = h
    for (let t = 0; t < 64; t++) {
      const t1 = k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]
      const t2 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))
      ;[a, b, c, d, e, f, g, k] = [(t1 + t2) | 0, a, b, c, (d + t1) | 0, e, f, g]
    }
    ;[a, b, c, d, e, f, g, k].forEach((x, i) => (h[i] = (h[i] + x) | 0))
  }
  return h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
}
const toHex = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
const utf8 = (s: string) => Array.from(new TextEncoder().encode(s))
const sha256Hex = (text: string): string => toHex(sha256(utf8(text)))

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
function parseCookie(value: string): string[] | null {
  if (!/^[0-9a-f]{12}:[0-9a-f]{64}$/.test(value)) return null
  return value.split(":")
}
function decide(rows: Record<string, [string, string, number]>, cookie: string, now: number): string {
  const p = parseCookie(cookie)
  if (!p) return "malformed"
  const row = rows[p[0]]
  if (!row) return "unknown"
  if (!same(sha256Hex(p[1]), row[1])) return "theft"
  if (now >= row[2]) return "expired"
  return "ok"
}
