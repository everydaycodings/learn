function sha256(msg: number[]): number[] {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]
  const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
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
    ;[a, b, c, d, e, f, g, hh].forEach((v, i) => (h[i] = (h[i] + v) >>> 0))
  }
  return h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
}

function keyBlock(key: number[]): number[] {
  const k = key.length > 64 ? sha256(key) : key
  return k.concat(new Array(64 - k.length).fill(0))
}

function xorPad(block: number[], pad: number): number[] {
  return block.map((x) => x ^ pad)
}

function hmacSha256(key: number[], msg: number[]): number[] {
  const block = keyBlock(key)
  const inner = sha256([...xorPad(block, 0x36), ...msg])
  return sha256([...xorPad(block, 0x5c), ...inner])
}

function utf8(text: string): number[] {
  return Array.from(new TextEncoder().encode(text))
}

function extract(salt: number[], secret: number[]): number[] {
  return hmacSha256(salt.length ? salt : new Array(32).fill(0), secret)
}

function expand(prk: number[], info: number[], length: number): number[] {
  const out: number[] = []
  let block: number[] = []
  for (let i = 1; out.length < length; i++) {
    block = hmacSha256(prk, [...block, ...info, i])
    out.push(...block)
  }
  return out.slice(0, length)
}

function hkdf(secret: number[], salt: number[], info: number[], length: number): number[] {
  return expand(extract(salt, secret), info, length)
}

// A small stand-in lock made from HMAC: a stream of HMAC blocks XORed with the message, then a 16-byte HMAC tag over nonce, header and ciphertext.
// The listing in this lesson uses AES-GCM; this is only here so that exercises run in the page.
function be32(n: number): number[] {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
}

function stream(key: number[], nonce: number[], i: number): number[] {
  return hmacSha256(key, [...utf8("ks"), ...nonce, ...be32(i)])
}

function tagOf(key: number[], nonce: number[], aad: number[], ct: number[]): number[] {
  return hmacSha256(key, [...utf8("tag"), ...nonce, ...be32(aad.length), ...aad, ...ct]).slice(0, 16)
}

// Returns the ciphertext followed by the 16-byte tag.
function aeadSeal(key: number[], nonce: number[], aad: number[], pt: number[]): number[] {
  const ct = pt.map((b, i) => b ^ stream(key, nonce, Math.floor(i / 32))[i % 32])
  return [...ct, ...tagOf(key, nonce, aad, ct)]
}

// Returns the plaintext, or null when the tag does not match.
function aeadOpen(key: number[], nonce: number[], aad: number[], blob: number[]): number[] | null {
  const ct = blob.slice(0, -16)
  const tag = blob.slice(-16)
  const want = tagOf(key, nonce, aad, ct)
  if (want.some((b, i) => b !== tag[i])) return null
  return ct.map((b, i) => b ^ stream(key, nonce, Math.floor(i / 32))[i % 32])
}

function chainStep(ck: number[]): [number[], number[]] {
  return [hmacSha256(ck, [1]), hmacSha256(ck, [2])]
}

type Stored = [number, number[]]
function takeKey(ck: number[], nr: number, n: number, skipped: Stored[], maxSkip: number): [number[], number[], number, Stored[]] | null {
  const at = skipped.findIndex(([i]) => i === n)
  if (at >= 0) return [skipped[at][1], ck, nr, skipped.filter((_, i) => i !== at)]
  if (n < nr || n - nr > maxSkip) return null
  const stored = [...skipped]
  while (nr < n) {
    const [mk, next] = chainStep(ck)
    stored.push([nr, mk])
    ck = next
    nr++
  }
  const [mk, next] = chainStep(ck)
  return [mk, next, nr + 1, stored]
}

const AD0 = utf8("alice+bob ratchet v1")

// The header here is just the message number n. It is not hidden, but it is covered by the check.
function openMessage(mk: number[], n: number, ct: number[]): number[] | null {
  return aeadOpen(mk, new Array(12).fill(0), [...AD0, n], ct)
}
