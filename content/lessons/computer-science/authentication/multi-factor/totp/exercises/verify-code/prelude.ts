function sha1(msg: number[]): number[] {
  const rotl = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0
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
      const [f, k] = t < 20 ? [(b & c) | (~b & d), 0x5a827999] : t < 40 ? [b ^ c ^ d, 0x6ed9eba1] : t < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6]
      const tmp = (rotl(a, 5) + (f >>> 0) + e + k + w[t]) >>> 0
      e = d; d = c; c = rotl(b, 30); b = a; a = tmp
    }
    h = [(h[0] + a) >>> 0, (h[1] + b) >>> 0, (h[2] + c) >>> 0, (h[3] + d) >>> 0, (h[4] + e) >>> 0]
  }
  return h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
}

function hmacSha1(key: number[], msg: number[]): number[] {
  let k = key.length > 64 ? sha1(key) : key
  k = k.concat(new Array(64 - k.length).fill(0))
  const inner = sha1([...k.map((x) => x ^ 0x36), ...msg])
  return sha1([...k.map((x) => x ^ 0x5c), ...inner])
}

function toBytes(text: string): number[] {
  return Array.from(new TextEncoder().encode(text))
}

function counterBytes(counter: number): number[] {
  const out: number[] = []
  let c = counter
  for (let i = 0; i < 8; i++) { out.unshift(c % 256); c = Math.floor(c / 256) }
  return out
}

function truncate(digest: number[]): number {
  const offset = digest[digest.length - 1] & 0x0f
  return (((digest[offset] & 0x7f) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3]) >>> 0
}

function hotp(key: string, counter: number): string {
  const digest = hmacSha1(toBytes(key), counterBytes(counter))
  return String(truncate(digest) % 1000000).padStart(6, "0")
}

function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
