// Steganalysis: finding last-bit hiding. Everything the lesson shows comes from here.
// Covers (the lesson's picture and two more), two ways to hide (replace the last bit, or add or subtract 1),
// three detectors (pairs of values with the chi-square test, RS analysis, and a check of how the colours relate),
// and the chi-square distribution they need. No imports but the picture size: runs in the page and in a Node check.
// Integer maths wherever a listing in another language has to match it.
import { H, W } from "./stego.ts"

export const lcg = (s: number) => (Math.imul(s, 1664525) + 1013904223) >>> 0 // the same 32-bit generator as the picture's

// ---- covers ----
/** How much noise a camera adds: 3 is the lesson's picture (0 to 3 on every value), 1 is a quieter sensor (0 or 1), 0 is none. */
export type Noise = 0 | 1 | 3
export const SEED = 12345
export const SMOOTH = 64 // the grey picture is SMOOTH x SMOOTH

/** The lesson's picture (48 x 32, three values per pixel) with a chosen noise. Noise 3 and seed 12345 is exactly the picture of the steganography lesson. */
export function makeCover(noise: Noise = 3, seed = SEED): number[] {
  const px: number[] = []
  let s = seed
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      s = lcg(s)
      const n = (s >>> 24) & noise
      let rgb = [70 + 3 * y, 120 + 2 * y, 200 + y]
      if ((x - 36) ** 2 + (y - 8) ** 2 <= 25) rgb = [240, 200, 70]
      const tri = Math.abs(((x * 2) % 16) - 8)
      if (y >= 20 + (tri >> 1)) rgb = [50 + 2 * y - 40, 120 + (tri << 2), 60]
      px.push(rgb[0] + n, rgb[1] + n, rgb[2] + n)
    }
  }
  return px
}

const wave = (t: number, period: number, amp: number) => { const m = t % period; return Math.floor((amp * (m < period / 2 ? m : period - m)) / (period / 2)) }
/** A smooth grey picture, 64 x 64, one value per pixel: two gentle waves plus noise of 0, 1 or 2. Neighbours are close, as in a photograph. */
export function makeSmooth(seed = 1): number[] {
  const px: number[] = []
  let s = seed
  for (let y = 0; y < SMOOTH; y++) {
    for (let x = 0; x < SMOOTH; x++) {
      s = lcg(s); const a = (s >>> 24) & 1
      s = lcg(s); const b = (s >>> 24) & 1
      px.push(60 + wave(x, 40, 50) + wave(y, 28, 40) + a + b)
    }
  }
  return px
}

export type CoverId = "lesson" | "quiet" | "smooth"
export const COVERS: Record<CoverId, { name: string; channels: number; make: (seed?: number) => number[] }> = {
  lesson: { name: "The lesson's picture", channels: 3, make: (seed = SEED) => makeCover(3, seed) },
  quiet: { name: "The same scene, quieter sensor", channels: 3, make: (seed = SEED) => makeCover(1, seed) },
  smooth: { name: "A smooth grey picture", channels: 1, make: (seed = 1) => makeSmooth(seed) },
}

// ---- two ways to hide a payload of random-looking bits (what an encrypted message looks like) ----
/** n bits that look like coin flips, from a seed. */
export function randomBits(n: number, seed: number): number[] {
  const out: number[] = []
  let s = seed >>> 0
  for (let i = 0; i < n; i++) { s = lcg(s); out.push((s >>> 20) & 1) }
  return out
}

/** Replacement: the last bit of value i becomes bit i. Without `order` the first bits.length values are used; with it, bit i goes to place order[i] (the keyed spread of the last lesson). */
export function replaceBits(px: number[], bits: number[], order?: number[]): number[] {
  const out = px.slice()
  bits.forEach((b, i) => { const at = order ? order[i] : i; out[at] = (out[at] & 254) | b })
  return out
}

/** The new value for one position when its last bit must be `bit`: unchanged if right, else 1 up or down (`up`), staying inside 0 to 255. */
export const matchValue = (v: number, bit: number, up: boolean) => ((v & 1) === bit ? v : v === 0 ? 1 : v === 255 ? 254 : up ? v + 1 : v - 1)

/** Matching: when the last bit is wrong, add 1 or subtract 1 (chosen by a coin from the seed). The last bit is right afterwards, but a value may leave its pair. */
export function matchBits(px: number[], bits: number[], seed: number, order?: number[]): number[] {
  const out = px.slice()
  let s = seed >>> 0
  bits.forEach((b, i) => {
    const at = order ? order[i] : i
    if ((out[at] & 1) === b) return
    s = lcg(s)
    out[at] = matchValue(out[at], b, ((s >>> 24) & 1) === 1)
  })
  return out
}

// ---- the chi-square distribution ----
// Lanczos approximation (g = 7, nine terms) of ln of the gamma function, for z at least 1/2.
const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]
export function lnGamma(z: number): number {
  let a = LANCZOS[0]
  const t = z - 1 + 7.5
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (z - 1 + i)
  return 0.5 * Math.log(2 * Math.PI) + (z - 0.5) * Math.log(t) - t + Math.log(a)
}

/** Q(a, x): the regularized upper incomplete gamma function. Series below a + 1, continued fraction above (Numerical Recipes, section 6.2). */
export function gammaQ(a: number, x: number): number {
  if (x <= 0) return 1
  if (x < a + 1) {
    let ap = a, sum = 1 / a, del = sum
    for (let n = 0; n < 1000 && Math.abs(del) > Math.abs(sum) * 1e-15; n++) { ap += 1; del *= x / ap; sum += del }
    return 1 - sum * Math.exp(-x + a * Math.log(x) - lnGamma(a))
  }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a)
    b += 2
    d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300
    c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300
    d = 1 / d
    const delta = d * c
    h *= delta
    if (Math.abs(delta - 1) < 1e-15) break
  }
  return Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h
}

/** The chance that a chi-square number with `df` degrees of freedom is at least x. */
export const chiSquareTail = (x: number, df: number) => gammaQ(df / 2, x / 2)

// ---- detector 1: pairs of values (Westfeld and Pfitzmann) ----
export const histogram = (px: number[], from = 0, to = px.length) => { const h = new Array<number>(256).fill(0); for (let i = from; i < to; i++) h[px[i]]++; return h }
export const MIN_EXPECTED = 4 // a pair whose two values together occur fewer than 8 times is left out: the statistic needs counts that are not tiny

export type Pairs = { chi2: number; df: number; p: number | null; bins: number }
/**
 * Values 2k and 2k+1 form a pair. Rewriting last bits makes the two counts of a pair equal. The statistic adds up, over pairs, (count of 2k - mean)^2 / mean,
 * with the mean taken over both counts, as in the paper. p is the chance that a chi-square number with (pairs - 1) degrees of freedom
 * is at least that large: near 1 means the pairs are as equal as hiding would leave them, near 0 means they are clearly unequal. null when fewer than two pairs count.
 */
export function pairsTest(px: number[], from = 0, to = px.length): Pairs {
  const h = histogram(px, from, to)
  let chi2 = 0, bins = 0
  for (let k = 0; k < 128; k++) {
    const e = (h[2 * k] + h[2 * k + 1]) / 2
    if (e < MIN_EXPECTED) continue
    chi2 += (h[2 * k] - e) ** 2 / e
    bins++
  }
  return bins >= 2 ? { chi2, df: bins - 1, p: chiSquareTail(chi2, bins - 1), bins } : { chi2, df: bins - 1, p: null, bins }
}

/** The test on the first `end` values, for `parts` window ends spread over the whole list: how far the message seems to reach. */
export function progressive(px: number[], parts = 16): { end: number; test: Pairs }[] {
  return Array.from({ length: parts }, (_, k) => { const end = Math.round((px.length * (k + 1)) / parts); return { end, test: pairsTest(px, 0, end) } })
}
/** A window passes when its p is at least 1/2. The estimated length is the last window end before the first one that fails (windows with no p are skipped). */
export function reach(curve: { end: number; test: Pairs }[]): number {
  let at = 0
  for (const w of curve) { if (w.test.p === null) continue; if (w.test.p < 0.5) break; at = w.end }
  return at
}

// ---- detector 2: RS analysis (Fridrich, Goljan and Du) ----
const flip1 = (v: number) => v ^ 1 // 2k <-> 2k+1
const flip2 = (v: number) => ((v + 1) ^ 1) - 1 // 2k-1 <-> 2k
const roughness = (g: number[]) => { let s = 0; for (let i = 1; i < g.length; i++) s += Math.abs(g[i] - g[i - 1]); return s }
/** In groups of four neighbours, flip the middle two by `flip` (or by the opposite flip for the negative mask) and count groups that get rougher (r) and smoother (s). */
function rsCounts(plane: number[], negative: boolean): { r: number; s: number } {
  const f = negative ? flip2 : flip1
  const out = { r: 0, s: 0 }
  for (let a = 0; a + 4 <= plane.length; a += 4) {
    const v = plane.slice(a, a + 4)
    const rough0 = roughness(v)
    const rough1 = roughness([v[0], f(v[1]), f(v[2]), v[3]])
    if (rough1 > rough0) out.r++
    else if (rough1 < rough0) out.s++
  }
  return out
}
/** The picture as `channels` lists, one per colour, each in reading order (RS looks at neighbours of the same colour). */
export const planes = (px: number[], channels: number) => Array.from({ length: channels }, (_, c) => px.filter((_, i) => i % channels === c))

export type RS = { d0: number; dn0: number; d1: number; dn1: number; groups: number; p: number | null }
/**
 * RS analysis. d0 is (rougher - smoother) groups when the middle two values are flipped one way, dn0 the same the other way;
 * d1 and dn1 are the same after every last bit of the picture is flipped. In a clean picture d0 is about dn0. Hiding a fraction p of the values
 * moves them apart, and the four numbers fix p through a quadratic. null when the quadratic has no real root.
 */
export function rsAnalysis(px: number[], channels = 1): RS {
  const flipped = px.map((v) => v ^ 1)
  let d0 = 0, dn0 = 0, d1 = 0, dn1 = 0, groups = 0
  const one = planes(px, channels), two = planes(flipped, channels)
  for (let c = 0; c < channels; c++) {
    groups += Math.floor(one[c].length / 4)
    const [a, an, b, bn] = [rsCounts(one[c], false), rsCounts(one[c], true), rsCounts(two[c], false), rsCounts(two[c], true)]
    d0 += a.r - a.s; dn0 += an.r - an.s; d1 += b.r - b.s; dn1 += bn.r - bn.s
  }
  if (groups === 0) return { d0, dn0, d1, dn1, groups, p: null }
  const [D0, DN0, D1, DN1] = [d0 / groups, dn0 / groups, d1 / groups, dn1 / groups]
  const qa = 2 * (D1 + D0), qb = DN0 - DN1 - D1 - 3 * D0, qc = D0 - DN0
  const disc = qb * qb - 4 * qa * qc
  if (Math.abs(qa) < 1e-12 || disc < 0) return { d0, dn0, d1, dn1, groups, p: null }
  const roots = [(-qb + Math.sqrt(disc)) / (2 * qa), (-qb - Math.sqrt(disc)) / (2 * qa)]
  const x = Math.abs(roots[0]) < Math.abs(roots[1]) ? roots[0] : roots[1]
  return { d0, dn0, d1, dn1, groups, p: x / (x - 0.5) }
}

// ---- detector 3: how the colours relate (works because of how the lesson's picture is built) ----
/** For every pixel, the last bit of colour a XOR the last bit of colour b. In the lesson's picture red, green and blue get the same noise, so this never depends on the noise. */
export const relation = (px: number[], a = 0, b = 1) => Array.from({ length: px.length / 3 }, (_, i) => (px[i * 3 + a] ^ px[i * 3 + b]) & 1)
/** How many pixels of a 0/1 picture of width w differ from both the pixel on their left and the one on their right (the first and last of a row cannot). */
export function isolated(bits: number[], w: number): number[] {
  const at: number[] = []
  for (let i = 0; i < bits.length; i++) {
    const x = i % w
    if (x > 0 && x < w - 1 && bits[i] !== bits[i - 1] && bits[i] !== bits[i + 1]) at.push(i)
  }
  return at
}
/** Isolated bits in the red-green picture: the detector's score. */
export const speckles = (px: number[]) => isolated(relation(px, 0, 1), W).length

// ---- a rule for every detector, to test on many covers ----
/** The fixed rules of the lesson: raise the alarm when the score is above the limit. */
export const LIMIT = { pairs: 0.5, rs: 0.15, speckles: 7 }
/** Share of scores above the limit. */
export const alarmRate = (scores: number[], limit: number) => scores.filter((v) => v > limit).length / scores.length
