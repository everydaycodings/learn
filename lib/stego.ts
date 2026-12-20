// Steganography in pixels. A picture is a list of numbers, three per pixel (red, green, blue), each 0 to 255.
// Everything the lesson shows comes from here: the picture, hiding, finding, damage, and the sealed example.
// No imports: runs in the page and in a Node check. Integer maths only, so the listings in other languages match it.

export type Picture = { w: number; h: number; px: number[] } // px[(y * w + x) * 3 + c], c = 0 red, 1 green, 2 blue
export const W = 48
export const H = 32
export const MESSAGE = "MEET AT 6"
export const KEY = 20261220 // lesson-only number that picks the order of the keyed spread

const lcg = (s: number) => (Math.imul(s, 1664525) + 1013904223) >>> 0 // 32-bit linear congruential generator

/** The lesson's picture: sky, sun and two rows of hills, plus a little noise (0 to 3) on every value, like a camera. */
export function makePicture(): Picture {
  const px: number[] = []
  let s = 12345
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      s = lcg(s)
      const n = (s >>> 24) & 3
      let rgb = [70 + 3 * y, 120 + 2 * y, 200 + y] // sky, lighter towards the horizon
      if ((x - 36) ** 2 + (y - 8) ** 2 <= 25) rgb = [240, 200, 70] // sun
      const tri = Math.abs(((x * 2) % 16) - 8) // 0..8, a zigzag
      if (y >= 20 + (tri >> 1)) rgb = [50 + 2 * y - 40, 120 + (tri << 2), 60] // hills
      px.push(rgb[0] + n, rgb[1] + n, rgb[2] + n)
    }
  }
  return { w: W, h: H, px }
}

export const toBytes = (text: string) => Array.from(new TextEncoder().encode(text))
export const fromBytes = (b: number[]) => new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(b))
export const toHex = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
export const fromHex = (h: string) => (h.match(/../g) ?? []).map((x) => parseInt(x, 16))

/** Bits of each byte, top bit first. */
export const toBits = (bytes: number[]) => bytes.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1))
export const fromBits = (bits: number[]) => Array.from({ length: Math.floor(bits.length / 8) }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((a, b) => a * 2 + b, 0))

/** What goes into the picture: a 16-bit length (in bytes), then the message bits. */
export const stream = (data: number[]) => [...toBits([data.length >> 8, data.length & 255]), ...toBits(data)]

/** How many message bytes fit in n colour values: one bit each, minus the 16-bit length. */
export const capacity = (n: number) => Math.max(0, Math.floor((n - 16) / 8))

/** Order of positions for the keyed spread: a shuffle of 0..n-1 driven by the key. The generator is a toy and is not secret-safe. */
export function keyedOrder(n: number, key: number): number[] {
  const o = Array.from({ length: n }, (_, i) => i)
  let s = key >>> 0
  for (let i = n - 1; i > 0; i--) {
    s = lcg(s)
    const j = (s >>> 8) % (i + 1)
    ;[o[i], o[j]] = [o[j], o[i]]
  }
  return o
}

/** Hide data in the lowest bit of the values, in `order` (default: from the top). Returns a new list. */
export function embed(px: number[], data: number[], order?: number[]): number[] {
  const bits = stream(data)
  if (data.length > 65535 || bits.length > px.length) throw new Error(`too long: ${data.length} bytes, room for ${capacity(px.length)}`)
  const out = px.slice()
  bits.forEach((bit, i) => {
    const at = order ? order[i] : i
    out[at] = (out[at] & 254) | bit
  })
  return out
}

/** Read the length, then that many bytes. Returns null when the length cannot be right (a damaged picture). */
export function extract(px: number[], order?: number[]): number[] | null {
  const at = (i: number) => px[order ? order[i] : i] & 1
  if (px.length < 16) return null
  const n = fromBits(Array.from({ length: 16 }, (_, i) => at(i)))
  const len = n[0] * 256 + n[1]
  if (16 + len * 8 > px.length) return null
  return fromBits(Array.from({ length: len * 8 }, (_, i) => at(16 + i)))
}

/** What a damaged picture gives back: the text, or why there is none. */
export function readText(px: number[], order?: number[]): { text: string; ok: boolean; len: number } {
  const bytes = extract(px, order)
  if (!bytes) return { text: "", ok: false, len: lengthField(px, order) }
  return { text: fromBytes(bytes), ok: true, len: bytes.length }
}
export const lengthField = (px: number[], order?: number[]) => {
  let n = 0
  for (let i = 0; i < 16; i++) n = n * 2 + (px[order ? order[i] : i] & 1)
  return n
}

/** Only the lowest bit of every value, drawn as 0 or 255. */
export const lowPlane = (px: number[]) => px.map((v) => (v & 1) * 255)

export function compare(a: number[], b: number[]) {
  let changed = 0, biggest = 0
  a.forEach((v, i) => { const d = Math.abs(v - b[i]); if (d) changed++; if (d > biggest) biggest = d })
  return { changed, biggest, total: a.length }
}

/** Share of the first n lowest bits that are the same in both pictures. */
export const bitsKept = (a: number[], b: number[], n: number) => { let k = 0; for (let i = 0; i < n; i++) if ((a[i] & 1) === (b[i] & 1)) k++; return k / n }

// ---- damage ----
const clamp = (v: number) => Math.max(0, Math.min(255, v))
export const brighten = (p: Picture, d: number): Picture => ({ ...p, px: p.px.map((v) => clamp(v + d)) })
export function crop(p: Picture, x0: number, y0: number, w: number, h: number): Picture {
  const px: number[] = []
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) for (let c = 0; c < 3; c++) px.push(p.px[(y * p.w + x) * 3 + c])
  return { w, h, px }
}
/** Shrink to half size by averaging 2 by 2 blocks, then stretch back by repeating pixels: what a resize and back does. */
export function halveAndBack(p: Picture): Picture {
  const px = new Array<number>(p.px.length)
  for (let y = 0; y < p.h; y += 2) for (let x = 0; x < p.w; x += 2) for (let c = 0; c < 3; c++) {
    const at = (dx: number, dy: number) => p.px[((y + dy) * p.w + x + dx) * 3 + c]
    const m = Math.round((at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1)) / 4)
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) px[((y + dy) * p.w + x + dx) * 3 + c] = m
  }
  return { ...p, px }
}

// JPEG's lossy core: colour to YCbCr, 8 by 8 blocks, cosine transform, divide by a table and round, then undo. T.81 Annex K tables.
const QY = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99]
const QC = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, ...new Array(32).fill(99)]
const COS = Array.from({ length: 8 }, (_, u) => Array.from({ length: 8 }, (_, x) => Math.cos(((2 * x + 1) * u * Math.PI) / 16)))
const cu = (u: number) => (u === 0 ? Math.SQRT1_2 : 1)
const scaleQ = (t: number[], q: number) => { const s = q < 50 ? 5000 / q : 200 - 2 * q; return t.map((v) => Math.max(1, Math.min(255, Math.floor((v * s + 50) / 100)))) }

/** Squash and restore like a JPEG of the given quality (1 to 100), without the final file packing and without colour subsampling. Size must be a multiple of 8. */
export function jpeg(p: Picture, quality: number): Picture {
  const n = p.w * p.h
  const Y = new Array<number>(n), Cb = new Array<number>(n), Cr = new Array<number>(n)
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [p.px[i * 3], p.px[i * 3 + 1], p.px[i * 3 + 2]]
    Y[i] = 0.299 * r + 0.587 * g + 0.114 * b
    Cb[i] = -0.168736 * r - 0.331264 * g + 0.5 * b + 128
    Cr[i] = 0.5 * r - 0.418688 * g - 0.081312 * b + 128
  }
  const run = (ch: number[], q: number[]) => {
    const out = new Array<number>(n)
    for (let by = 0; by < p.h; by += 8) for (let bx = 0; bx < p.w; bx += 8) {
      const F = new Array<number>(64)
      for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) {
        let sum = 0
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) sum += (ch[(by + y) * p.w + bx + x] - 128) * COS[u][x] * COS[v][y]
        F[v * 8 + u] = Math.round((0.25 * cu(u) * cu(v) * sum) / q[v * 8 + u]) * q[v * 8 + u] // the lossy step
      }
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        let sum = 0
        for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) sum += cu(u) * cu(v) * F[v * 8 + u] * COS[u][x] * COS[v][y]
        out[(by + y) * p.w + bx + x] = 0.25 * sum + 128
      }
    }
    return out
  }
  const qy = scaleQ(QY, quality), qc = scaleQ(QC, quality)
  const [y2, cb2, cr2] = [run(Y, qy), run(Cb, qc), run(Cr, qc)]
  const px = new Array<number>(n * 3)
  for (let i = 0; i < n; i++) {
    px[i * 3] = clamp(Math.round(y2[i] + 1.402 * (cr2[i] - 128)))
    px[i * 3 + 1] = clamp(Math.round(y2[i] - 0.344136 * (cb2[i] - 128) - 0.714136 * (cr2[i] - 128)))
    px[i * 3 + 2] = clamp(Math.round(y2[i] + 1.772 * (cb2[i] - 128)))
  }
  return { ...p, px }
}

// ---- sealed: encrypt first, then hide ----
// Fixed values for the lesson's example only. A real key is random and secret, and a nonce is never reused.
export const SEAL = {
  key: "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
  nonce: "a0a1a2a3a4a5a6a7a8a9aaab",
  blob: "a0a1a2a3a4a5a6a7a8a9aaabab5d3979658a569f544d21b3d1265c171f12393c63ec2c8c8d", // nonce, ciphertext, tag of MESSAGE under the AAD below; the check redoes it with Node crypto
}
/** Extra data the seal covers: the picture's size and every value with its lowest bit cleared, which hiding never changes. */
export const sealAad = (p: Picture) => [p.w, p.h, ...p.px.map((v) => v & 254)]
