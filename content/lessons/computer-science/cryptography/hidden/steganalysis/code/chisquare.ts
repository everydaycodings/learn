// The pairs-of-values test (Westfeld and Pfitzmann) on the lesson's picture. No imports needed.
const W = 48, H = 32
const MESSAGE = Array.from(new TextEncoder().encode("MEET AT 6"))

const lcg = (s: number) => (Math.imul(s, 1664525) + 1013904223) >>> 0 // @note The same small generator as the picture lesson, 32 bits wide.

// @step picture
function makePicture(noise: number): number[] {
  const px: number[] = []
  let s = 12345
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      s = lcg(s)
      const n = (s >>> 24) & noise // @note Camera noise. 3 is the lesson's picture; 1 is a quieter sensor.
      let [r, g, b] = [70 + 3 * y, 120 + 2 * y, 200 + y]
      if ((x - 36) ** 2 + (y - 8) ** 2 <= 25) [r, g, b] = [240, 200, 70]
      const tri = Math.abs(((x * 2) % 16) - 8)
      if (y >= 20 + (tri >> 1)) [r, g, b] = [50 + 2 * y - 40, 120 + (tri << 2), 60]
      px.push(r + n, g + n, b + n)
    }
  }
  return px
}
// @end

// @step hide
function randomBits(n: number, seed: number): number[] {
  const out: number[] = []
  let s = seed
  for (let i = 0; i < n; i++) {
    s = lcg(s)
    out.push((s >>> 20) & 1) // @note Coin flips, as an encrypted message looks.
  }
  return out
}

function messageBits(): number[] {
  const data = [0, MESSAGE.length, ...MESSAGE] // @note Two length bytes, then the letters: 88 bits, as in the picture lesson.
  return data.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1))
}

function replaceBits(px: number[], bits: number[]): number[] {
  const out = px.slice()
  bits.forEach((bit, i) => { out[i] = (out[i] & 254) | bit }) // @note Hiding by replacement: the last bit becomes the message bit.
  return out
}
// @end

// @step histogram
function histogram(px: number[], start: number, end: number): number[] {
  const h = new Array<number>(256).fill(0)
  for (const v of px.slice(start, end)) h[v]++ // @note How many times each value from 0 to 255 occurs in the part we look at.
  return h
}
// @end

// @step tail
function lnGamma(z: number): number {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]
  let a = c[0]
  const t = z - 1 + 7.5
  for (let i = 1; i < 9; i++) a += c[i] / (z - 1 + i)
  return 0.5 * Math.log(2 * Math.PI) + (z - 0.5) * Math.log(t) - t + Math.log(a) // @note A standard approximation of the logarithm of the gamma function.
}

function chiSquareTail(x0: number, df: number): number {
  const a = df / 2, x = x0 / 2 // @note The chance that a chi-square number with df degrees of freedom is at least x: an incomplete gamma function.
  if (x <= 0) return 1
  if (x < a + 1) {
    let ap = a, sum = 1 / a, delta = sum
    for (let n = 0; n < 1000 && Math.abs(delta) > Math.abs(sum) * 1e-15; n++) { ap += 1; delta *= x / ap; sum += delta }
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
// @end

// @step test
function pairsTest(px: number[], start: number, end: number): { chi2: number; df: number; p: number | null } {
  const h = histogram(px, start, end)
  let chi2 = 0, bins = 0
  for (let k = 0; k < 128; k++) {
    const e = (h[2 * k] + h[2 * k + 1]) / 2 // @note Values 2k and 2k+1 are a pair. If hiding rewrote the last bits, both counts sit near their mean e.
    if (e < 4) continue // @note A pair that hardly occurs says nothing, so it is left out.
    chi2 += (h[2 * k] - e) ** 2 / e // @note How far the first count of the pair is from the mean, squared, divided by the mean.
    bins++
  }
  if (bins < 2) return { chi2, df: bins - 1, p: null }
  return { chi2, df: bins - 1, p: chiSquareTail(chi2, bins - 1) } // @note p near 1: the pairs are as equal as hiding leaves them. Near 0: clearly unequal.
}
// @end

function report(name: string, what: string, px: number[], start: number, end: number) {
  const { chi2, df, p } = pairsTest(px, start, end)
  console.log(`${name.padEnd(8)}${what.padEnd(30)}chi2 ${chi2.toFixed(3).padStart(9)}  df ${String(df).padStart(3)}  p ${p === null ? "-" : p.toFixed(3)}`)
}

for (const [name, noise] of [["lesson", 3], ["quiet", 1]] as const) {
  const cover = makePicture(noise)
  const n = cover.length
  report(name, "clean", cover, 0, n)
  report(name, "MEET AT 6 (88 bits)", replaceBits(cover, messageBits()), 0, n)
  const quarter = replaceBits(cover, randomBits(1152, 5))
  report(name, "1152 bits, whole picture", quarter, 0, n)
  report(name, "1152 bits, first 1152 values", quarter, 0, 1152)
  report(name, "every value hidden", replaceBits(cover, randomBits(n, 5)), 0, n)
}
