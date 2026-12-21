// Watermarks and fingerprints on a grey picture. Every number the lesson shows comes from here.
// Integer maths for the picture, the mark and the score, so the listings in other languages print the same numbers.
// Only the normal-curve tail (the false-alarm rate) uses floating point.
import { jpeg, makePicture } from "./stego.ts"
import { fromText, sha256, toHex } from "./sha256.ts"

export type Gray = { w: number; h: number; px: number[] } // one grey value per pixel, 0 to 255, row by row
export const W = 48
export const H = 32
export const KEY = 20261221 // lesson-only number: the secret that makes the pattern
export const STRENGTH = 4 // how far the mark moves each grey value
export const ALPHA = 1e-6 // the false-alarm rate we accept: 1 in a million
export const MASTER = 20261222 // lesson-only master secret for the recipients' keys
export const RECIPIENTS = 8

const clamp = (v: number) => Math.max(0, Math.min(255, v))
const u32 = (x: number) => x >>> 0

/** Hash a 32-bit number to a scrambled 32-bit number (the finalizer of MurmurHash3). A toy: a real mark uses a keyed cryptographic generator. */
export function mix32(x: number): number {
  x = u32(x)
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return u32(x ^ (x >>> 16))
}
/** Entry i of the pattern for this key: +1 or -1. */
export const sign = (key: number, i: number): number => (mix32(u32(key) + Math.imul(i, 0x9e3779b9)) >>> 31 ? 1 : -1)
export const pattern = (key: number, n: number): number[] => Array.from({ length: n }, (_, i) => sign(key, i))

/** The lesson's picture: the sun-and-hills picture of the steganography lessons, turned to grey (integer weights 77, 150, 29 out of 256). */
export function makeGray(): Gray {
  const p = makePicture()
  const px: number[] = []
  for (let i = 0; i < p.w * p.h; i++) px.push((77 * p.px[i * 3] + 150 * p.px[i * 3 + 1] + 29 * p.px[i * 3 + 2]) >> 8)
  return { w: p.w, h: p.h, px }
}

/** Add the key's pattern, times the strength, to every grey value. */
export const embed = (px: number[], key: number, strength: number): number[] => px.map((v, i) => clamp(v + strength * sign(key, i)))

/** Each pixel minus the mean of its four neighbours, times four (so it stays an integer). Edge pixels are skipped: the result has (w-2)*(h-2) entries. */
export function highPass(px: number[], w: number, h: number): number[] {
  const out: number[] = []
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x
    out.push(4 * px[i] - px[i - 1] - px[i + 1] - px[i - w] - px[i + w])
  }
  return out
}

export type Detection = { S: number; Q: number; m: number; score: number; z: number }
/**
 * Look for the pattern of `key` in a picture. S adds up (high-passed value x pattern), Q adds up (high-passed value)^2,
 * m counts the pixels used. score = S / (4 m) estimates the strength. z = S / sqrt(Q) counts how many "typical wobbles" above chance.
 * (ox, oy) says where this picture's top-left corner sat in the original, which is 0 unless it was cut; w0 is the original width.
 */
export function detect(px: number[], w: number, h: number, key: number, ox = 0, oy = 0, w0 = w): Detection {
  const hp = highPass(px, w, h)
  let S = 0, Q = 0, k = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const v = hp[k++]
    S += v * sign(key, (y + oy) * w0 + x + ox)
    Q += v * v
  }
  return { S, Q, m: k, score: S / (4 * k), z: Q ? S / Math.sqrt(Q) : 0 }
}

// ---- the false-alarm rate ----
/** Chance that a number from the standard normal curve lies above z. Series for small z, continued fraction (Mills ratio) from z = 3. */
export function normalTail(z: number): number {
  if (z < 0) return 1 - normalTail(-z)
  const phi = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI)
  if (z >= 3) {
    let t = z
    for (let k = 60; k >= 1; k--) t = z + k / t
    return phi / t
  }
  // erf(x) = 2/sqrt(pi) * sum (-1)^n x^(2n+1) / (n! (2n+1)), x = z / sqrt(2)
  const x = z / Math.SQRT2
  let sum = 0, term = x
  for (let n = 0; n < 80; n++) { sum += term / (2 * n + 1); term *= (-x * x) / (n + 1) }
  return 0.5 - 0.5 * ((2 / Math.sqrt(Math.PI)) * sum)
}
/** The z that a wrong key beats with chance `alpha` (found by halving the gap, between 3 and 40). */
export function threshold(alpha: number): number {
  let lo = 3, hi = 40
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (normalTail(mid) > alpha) lo = mid; else hi = mid }
  return (lo + hi) / 2
}
/** When you try n keys and want the chance of any false alarm to stay under alpha, each try gets alpha / n. */
export const thresholdFor = (alpha: number, n: number) => threshold(alpha / n)

// ---- attacks: each returns a new list of grey values ----
export const brighten = (px: number[], d: number) => px.map((v) => clamp(v + d))
/** Add a different whole number between -amp and amp to every value. */
export const addNoise = (px: number[], amp: number, seed = 99) => px.map((v, i) => clamp(v + (mix32(seed + Math.imul(i, 0x9e3779b9)) % (2 * amp + 1)) - amp))
/** Round every value to the nearest multiple of q (q even): the lossy heart of compression. */
export const roundTo = (px: number[], q: number) => px.map((v) => clamp(Math.floor((v + q / 2) / q) * q))
/** Paint a rectangle (x from x0 up to, not including, x1) with grey 128. */
export function blank(px: number[], w: number, x0: number, y0: number, x1: number, y1: number): number[] {
  return px.map((v, i) => { const x = i % w, y = Math.floor(i / w); return x >= x0 && x < x1 && y >= y0 && y < y1 ? 128 : v })
}
/** Keep a window cw wide and ch high, starting at (x0, y0). */
export function cut(g: Gray, x0: number, y0: number, cw: number, ch: number): Gray {
  const px: number[] = []
  for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) px.push(g.px[y * g.w + x])
  return { w: cw, h: ch, px }
}
/** Shrink to half size by averaging 2 by 2 blocks, then stretch back by repeating each pixel. */
export function halveAndBack(g: Gray): Gray {
  const px = new Array<number>(g.px.length)
  for (let y = 0; y < g.h; y += 2) for (let x = 0; x < g.w; x += 2) {
    const m = Math.floor((g.px[y * g.w + x] + g.px[y * g.w + x + 1] + g.px[(y + 1) * g.w + x] + g.px[(y + 1) * g.w + x + 1] + 2) / 4)
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) px[(y + dy) * g.w + x + dx] = m
  }
  return { ...g, px }
}
/** Replace every inner pixel by the mean of itself and its eight neighbours (a blur). Edge pixels stay. */
export function blur(g: Gray): Gray {
  const px = g.px.slice()
  for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) {
    let s = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += g.px[(y + dy) * g.w + x + dx]
    px[y * g.w + x] = Math.floor((s + 4) / 9)
  }
  return { ...g, px }
}
/** Squash and restore like a JPEG of the given quality (the steganography lesson's code, run on a grey picture). Uses floating point, so it is for the page and the check, not the listings. */
export function jpegGray(g: Gray, quality: number): Gray {
  const out = jpeg({ w: g.w, h: g.h, px: g.px.flatMap((v) => [v, v, v]) }, quality)
  return { ...g, px: g.px.map((_, i) => out.px[i * 3 + 1]) }
}
/** The attacker who knows the key: take the mark back out. */
export const remove = (px: number[], key: number, strength: number) => px.map((v, i) => clamp(v - strength * sign(key, i)))
/** Collusion: the copies are averaged value by value (rounded to the nearest whole number). */
export const average = (copies: number[][]) => copies[0].map((_, i) => Math.floor((2 * copies.reduce((a, c) => a + c[i], 0) + copies.length) / (2 * copies.length)))
/** Collusion, other kind: each value is taken from one of the copies, chosen at random. */
export const interleave = (copies: number[][], seed = 5) => copies[0].map((_, i) => copies[mix32(seed + Math.imul(i, 0x9e3779b9)) % copies.length][i])

// ---- fingerprints: one key per recipient ----
export const recipientKey = (master: number, id: number) => mix32(u32(master) + Math.imul(id + 1, 0x9e3779b1))
export type Trace = { z: number[]; limit: number; accused: number[] }
/** Score a leaked copy against every recipient's pattern. Anyone above the limit is accused. The limit counts all n tries. */
export function trace(px: number[], w: number, h: number, master: number, n: number, alpha = ALPHA): Trace {
  const z = Array.from({ length: n }, (_, id) => detect(px, w, h, recipientKey(master, id)).z)
  const limit = thresholdFor(alpha, n)
  return { z, limit, accused: z.flatMap((v, id) => (v > limit ? [id] : [])) }
}

// ---- the signed label ----
export const pictureHash = (px: number[]) => toHex(sha256(px))
/** The label that travels with a picture: who made it and a fingerprint of every grey value. The signature covers this exact text. */
export const manifestText = (px: number[], creator = "Hill Studio") => `{"creator":"${creator}","picture_sha256":"${pictureHash(px)}"}`
export const manifestBytes = (px: number[]) => fromText(manifestText(px))
/** Lesson-only signing seed: RFC 8032 section 7.1, test 1, as in the signatures lesson. A real key is random and secret. */
export const SIGN_SEED = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60"

/** The label of the lesson's example: recipient 5's copy, signed with SIGN_SEED. The check redoes the signature with Node's crypto and verifies it. */
export const LABEL_RECIPIENT = 5
export const LABEL_SIGNATURE = "84eb99b22236aedffa0cc34c0582258e812e95a1254723ba8f732c9570ca972706213873f9694277ba444d90c20fd4dbd4024ba135f1a64472072620e8b5110c"
