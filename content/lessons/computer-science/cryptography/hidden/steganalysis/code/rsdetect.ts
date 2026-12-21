// RS analysis, and how hiding by +1 or -1 slips past it and past the pairs test. No imports needed.
const SIDE = 64, W = 48, H = 32
const KEY = 20261220

const lcg = (s: number) => (Math.imul(s, 1664525) + 1013904223) >>> 0 // @note The same small generator as the picture lesson, 32 bits wide.

// @step pictures
const wave = (t: number, period: number, amp: number) => {
  const m = t % period
  return Math.floor((amp * (m < period / 2 ? m : period - m)) / (period / 2)) // @note A zigzag that rises and falls smoothly: neighbours are close.
}

function makeSmooth(): number[] {
  const px: number[] = []
  let s = 1
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      s = lcg(s); const a = (s >>> 24) & 1
      s = lcg(s); const b = (s >>> 24) & 1
      px.push(60 + wave(x, 40, 50) + wave(y, 28, 40) + a + b) // @note Two gentle waves plus noise of 0, 1 or 2: a stand-in for a grey photograph.
    }
  }
  return px
}

function makeQuiet(): number[] {
  const px: number[] = []
  let s = 12345
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      s = lcg(s)
      const n = (s >>> 24) & 1 // @note The lesson's scene, seen by a quieter sensor: noise of 0 or 1.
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
  for (let i = 0; i < n; i++) { s = lcg(s); out.push((s >>> 20) & 1) }
  return out
}

function keyedOrder(n: number, key: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i)
  let s = key
  for (let i = n - 1; i > 0; i--) {
    s = lcg(s)
    const j = (s >>> 8) % (i + 1)
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order // @note The keyed spread of the picture lesson: the message is not in one block.
}

function replaceBits(px: number[], bits: number[], order: number[]): number[] {
  const out = px.slice()
  bits.forEach((bit, i) => { out[order[i]] = (out[order[i]] & 254) | bit }) // @note Replacement: the last bit becomes the message bit.
  return out
}

function matchBits(px: number[], bits: number[], seed: number, order: number[]): number[] {
  const out = px.slice()
  let s = seed
  bits.forEach((bit, i) => {
    const at = order[i]
    if ((out[at] & 1) === bit) return // @note Already right: nothing to do.
    s = lcg(s)
    const up = ((s >>> 24) & 1) === 1 // @note A coin: add 1 or subtract 1. Either way the last bit is right afterwards.
    if (out[at] === 0) out[at] = 1
    else if (out[at] === 255) out[at] = 254
    else out[at] += up ? 1 : -1
  })
  return out
}
// @end

// @step rs
const flip1 = (v: number) => v ^ 1 // @note 2k and 2k+1 swap.
const flip2 = (v: number) => ((v + 1) ^ 1) - 1 // @note 2k-1 and 2k swap: the other way to pair the values.
const roughness = (g: number[]) => g.slice(1).reduce((sum, v, i) => sum + Math.abs(v - g[i]), 0) // @note How much a group of neighbours jumps up and down.

function rsCounts(px: number[], flip: (v: number) => number): number {
  let rougher = 0, smoother = 0
  for (let a = 0; a + 4 <= px.length; a += 4) {
    const g = px.slice(a, a + 4)
    const h = [g[0], flip(g[1]), flip(g[2]), g[3]] // @note Flip the middle two values of a group of four and see whether the group gets rougher or smoother.
    if (roughness(h) > roughness(g)) rougher++
    else if (roughness(h) < roughness(g)) smoother++
  }
  return rougher - smoother
}

function rsEstimate(px: number[]): number | null {
  const groups = Math.floor(px.length / 4)
  if (groups === 0) return null
  const every = px.map((v) => v ^ 1) // @note The same picture with every last bit flipped: the second half of the evidence.
  const [d0, e0] = [rsCounts(px, flip1) / groups, rsCounts(px, flip2) / groups]
  const [d1, e1] = [rsCounts(every, flip1) / groups, rsCounts(every, flip2) / groups]
  const [qa, qb, qc] = [2 * (d1 + d0), e0 - e1 - d1 - 3 * d0, d0 - e0] // @note Hiding a share p of the values bends these four numbers along known curves. Solving gives p.
  const disc = qb * qb - 4 * qa * qc
  if (Math.abs(qa) < 1e-12 || disc < 0) return null
  const roots = [(-qb + Math.sqrt(disc)) / (2 * qa), (-qb - Math.sqrt(disc)) / (2 * qa)]
  const x = Math.abs(roots[0]) < Math.abs(roots[1]) ? roots[0] : roots[1]
  return x / (x - 0.5)
}
// @end

// @step pairs
function pairsRatio(px: number[]): number {
  const h = new Array<number>(256).fill(0)
  for (const v of px) h[v]++
  let chi2 = 0, bins = 0
  for (let k = 0; k < 128; k++) {
    const e = (h[2 * k] + h[2 * k + 1]) / 2
    if (e < 4) continue
    chi2 += (h[2 * k] - e) ** 2 / e
    bins++
  }
  return chi2 / (bins - 1) // @note The pairs statistic divided by its degrees of freedom. Far above 1: pairs unequal. Near 1/2: pairs as equal as full hiding leaves them.
}
// @end

const show = (p: number | null) => (p === null ? "    -" : p.toFixed(3).padStart(6))

const grey = makeSmooth()
const order = keyedOrder(grey.length, KEY)
console.log(`smooth grey picture, ${SIDE} x ${SIDE}. RS estimate of the share of values that carry a hidden bit:`)
console.log("share hidden   replace   matching")
for (const pct of [0, 10, 25, 50]) {
  const bits = randomBits(Math.floor((grey.length * pct) / 100), 5)
  console.log(`${String(pct).padStart(9)}%   ${show(rsEstimate(replaceBits(grey, bits, order)))}   ${show(rsEstimate(matchBits(grey, bits, 7, order)))}`)
}

const quiet = makeQuiet()
const bits = randomBits(quiet.length, 5)
const inOrder = quiet.map((_, i) => i)
console.log("pairs test, quiet colour picture, every value hidden (chi2 / df):")
console.log(`clean      ${pairsRatio(quiet).toFixed(3).padStart(8)}`)
console.log(`replace    ${pairsRatio(replaceBits(quiet, bits, inOrder)).toFixed(3).padStart(8)}`)
console.log(`matching   ${pairsRatio(matchBits(quiet, bits, 7, inOrder)).toFixed(3).padStart(8)}`)
