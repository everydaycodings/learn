// Given to you, so that you can focus on the checks:
// b64urlToText(part) turns one base64url part of a token into text (it throws on bad input).
// signatureOk(signingInput, signature, jwk) is true only when the base64url signature is a real ES256 signature (ECDSA on P-256 with SHA-256)
// of the signing input (the first two parts of the token joined by a dot), made by the key in jwk ({x, y}, base64url). It never throws.
function b64urlToText(part: string): string {
  const b64 = part.replaceAll("-", "+").replaceAll("_", "/")
  return new TextDecoder().decode(Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0)))
}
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
const P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn
const N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n
const B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn
const G: [bigint, bigint] = [0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n, 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n]
type Pt = [bigint, bigint] | null
const md = (a: bigint, m: bigint) => ((a % m) + m) % m
function inverse(a: bigint, m: bigint): bigint {
  let [r0, r1, s0, s1] = [m, md(a, m), 0n, 1n]
  while (r1 !== 0n) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1] }
  return md(s0, m)
}
function addPoints(p: Pt, q: Pt): Pt {
  if (!p) return q
  if (!q) return p
  if (p[0] === q[0] && md(p[1] + q[1], P) === 0n) return null
  const s = p[0] === q[0] ? md((3n * p[0] * p[0] - 3n) * inverse(2n * p[1], P), P) : md((q[1] - p[1]) * inverse(q[0] - p[0], P), P)
  const x = md(s * s - p[0] - q[0], P)
  return [x, md(s * (p[0] - x) - p[1], P)]
}
function times(k: bigint, p: Pt): Pt {
  let out: Pt = null
  for (; k > 0n; k >>= 1n, p = addPoints(p, p)) if (k & 1n) out = addPoints(out, p)
  return out
}
const utf8 = (s: string) => Array.from(new TextEncoder().encode(s))
function bytesOf(text: string): number[] | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null
  const b64 = text.replaceAll("-", "+").replaceAll("_", "/")
  return Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0))
}
const big = (bytes: number[]) => BigInt("0x" + (bytes.map((b) => b.toString(16).padStart(2, "0")).join("") || "0"))
function signatureOk(signingInput: string, signature: string, jwk: { x: string; y: string }): boolean {
  const sig = bytesOf(signature), xb = bytesOf(jwk.x), yb = bytesOf(jwk.y)
  if (!sig || sig.length !== 64 || !xb || xb.length !== 32 || !yb || yb.length !== 32) return false
  const [r, s, x, y] = [big(sig.slice(0, 32)), big(sig.slice(32)), big(xb), big(yb)]
  if (r < 1n || r >= N || s < 1n || s >= N || md(y * y - x * x * x + 3n * x - B, P) !== 0n) return false // the key must be on the curve
  const w = inverse(s, N)
  const point = addPoints(times(md(big(sha256(utf8(signingInput))) * w, N), G), times(md(r * w, N), [x, y]))
  return point !== null && md(point[0], N) === r
}
