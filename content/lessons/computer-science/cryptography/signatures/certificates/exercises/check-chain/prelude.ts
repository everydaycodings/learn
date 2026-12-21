type Cert = { subject: string; names: string[]; key: number[]; issuer: string; from: string; to: string; ca: boolean; pathLen: number | null; R: number[]; s: number }
// Given: the toy signature check of the last lesson, on the curve y² = x³ + 2x + 2 on a clock of 17, with SHA-256 for the challenge.
// tbs(cert) is the certificate's text, and verifySignature(key, text, R, s) checks a signature made over that text. You do not need to read the rest.
type Pt = number[] | null
const P = 17, A = 2, N = 19, G: Pt = [5, 1]
const mod = (a: number, m: number) => ((a % m) + m) % m
const inv = (a: number, m: number) => { for (let x = 1; x < m; x++) if (mod(a * x, m) === 1) return x; return 0 }
function addPt(p: Pt, q: Pt): Pt {
  if (!p) return q
  if (!q) return p
  if (p[0] === q[0] && mod(p[1] + q[1], P) === 0) return null
  const m = p[0] === q[0] ? mod((3 * p[0] * p[0] + A) * inv(2 * p[1], P), P) : mod((q[1] - p[1]) * inv(mod(q[0] - p[0], P), P), P)
  const x = mod(m * m - p[0] - q[0], P)
  return [x, mod(m * (p[0] - x) - p[1], P)]
}
function mulPt(k: number, p: Pt): Pt {
  let r: Pt = null
  for (const bit of k.toString(2)) { r = addPt(r, r); if (bit === "1") r = addPt(r, p) }
  return r
}
const primes: number[] = []
for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n)
const frac = (x: number) => Math.floor((x - Math.floor(x)) * 2 ** 32)
const K = primes.map((p) => frac(Math.cbrt(p)))
function sha256(msg: number[]): number[] {
  const H = primes.slice(0, 8).map((p) => frac(Math.sqrt(p)))
  const bytes = [...msg, 0x80]
  while (bytes.length % 64 !== 56) bytes.push(0)
  const bits = msg.length * 8
  for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bits / 2 ** (8 * i)) & 255)
  const rot = (x: number, n: number) => (x >>> n) | (x << (32 - n))
  for (let b = 0; b < bytes.length; b += 64) {
    const w: number[] = []
    for (let t = 0; t < 64; t++) {
      if (t < 16) w.push((bytes[b + 4 * t] << 24) | (bytes[b + 4 * t + 1] << 16) | (bytes[b + 4 * t + 2] << 8) | bytes[b + 4 * t + 3])
      else w.push((w[t - 16] + (rot(w[t - 15], 7) ^ rot(w[t - 15], 18) ^ (w[t - 15] >>> 3)) + w[t - 7] + (rot(w[t - 2], 17) ^ rot(w[t - 2], 19) ^ (w[t - 2] >>> 10))) | 0)
    }
    let [a, b1, c, d, e, f, g, h] = H
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b1) ^ (a & c) ^ (b1 & c))) | 0
      ;[h, g, f, e, d, c, b1, a] = [g, f, e, (d + t1) | 0, c, b1, a, (t1 + t2) | 0]
    }
    ;[a, b1, c, d, e, f, g, h].forEach((v, i) => (H[i] = (H[i] + v) | 0))
  }
  return H.flatMap((v) => [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255])
}
const fold = (digest: number[]) => digest.reduce((acc, b) => (acc * 256 + b) % N, 0)
const tbs = (c: Cert): string =>
  [`subject=${c.subject}`, `names=${c.names.join(",")}`, `key=${c.key[0]},${c.key[1]}`, `issuer=${c.issuer}`, `from=${c.from}`, `to=${c.to}`, `ca=${c.ca}`, `pathLen=${c.pathLen ?? "none"}`].join("\n")
function verifySignature(key: number[], text: string, R: number[], s: number): boolean {
  const e = fold(sha256([...R, ...key, ...new TextEncoder().encode(text)]))
  return s >= 0 && s < N && JSON.stringify(mulPt(s, G)) === JSON.stringify(addPt(R, mulPt(e, key)))
}

// Given, from the earlier exercises:
const validOn = (notBefore: string, notAfter: string, today: string) => notBefore <= today && today <= notAfter
function hostMatches(pattern: string, host: string): boolean {
  const p = pattern.toLowerCase().split("."), h = host.toLowerCase().split(".")
  if (p.length !== h.length || p.includes("") || h.includes("")) return false
  return p.every((label, i) => (i === 0 && label === "*") || label === h[i])
}
const signedBy = (cert: Cert, issuer: Cert) => cert.issuer === issuer.subject && verifySignature(issuer.key, tbs(cert), cert.R, cert.s)
const mayIssue = (ca: boolean, pathLen: number | null, below: number) => ca && (pathLen === null || below <= pathLen)
