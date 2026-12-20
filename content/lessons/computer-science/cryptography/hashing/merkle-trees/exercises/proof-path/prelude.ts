// Given to you: sha256 takes a list of bytes (numbers 0 to 255) and returns its 32 bytes as a list.
// toHex and fromHex turn a list of bytes into hex text and back, and utf8 turns text into bytes.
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
const fromHex = (h: string) => (h.match(/../g) ?? []).map((x) => parseInt(x, 16))
const utf8 = (s: string) => Array.from(new TextEncoder().encode(s))
// leafHash(text) is given: the hash of one file, with the 00 tag in front.
function leafHash(text: string): string {
  return toHex(sha256([0, ...utf8(text)]))
}
// nodeHash(left, right) is given: the hash of a pair, with the 01 tag in front.
function nodeHash(left: string, right: string): string {
  return toHex(sha256([1, ...fromHex(left), ...fromHex(right)]))
}
// nextLevel(hashes) is given: one level up, as you wrote it in the exercise before.
function nextLevel(hashes: string[]): string[] {
  const up: string[] = []
  for (let i = 0; i < hashes.length; i += 2) up.push(i + 1 < hashes.length ? nodeHash(hashes[i], hashes[i + 1]) : hashes[i])
  return up
}
