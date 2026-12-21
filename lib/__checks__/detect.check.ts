// Checks lib/detect.ts. Run: node lib/__checks__/detect.check.ts
// Independent truth: chi-square tail values from the published table (NIST/SEMATECH e-Handbook, section 1.3.6.7.4, and closed forms for 2 and 4 degrees of freedom),
// ln gamma at known points, and the lesson's picture from lib/stego.ts. Detector behaviour is checked by counting over 200 covers, and printed.
import assert from "node:assert/strict"
import { H, KEY, MESSAGE, W, embed, keyedOrder, makePicture, toBytes } from "../stego.ts"
import { COVERS, LIMIT, SEED, alarmRate, chiSquareTail, gammaQ, histogram, isolated, lnGamma, makeCover, makeSmooth, matchBits, matchValue, pairsTest, progressive, randomBits, reach, relation, replaceBits, rsAnalysis, speckles } from "../detect.ts"

const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`)

// the distribution
near(lnGamma(0.5), Math.log(Math.sqrt(Math.PI)), 1e-13, "ln gamma(1/2)")
near(lnGamma(1), 0, 1e-13, "ln gamma(1)")
near(lnGamma(5), Math.log(24), 1e-13, "ln gamma(5)")
for (const x of [0.5, 1, 2, 7.3, 20]) near(chiSquareTail(x, 2), Math.exp(-x / 2), 1e-13, "df 2 closed form")
for (const x of [0.5, 1, 2, 7.3, 20]) near(chiSquareTail(x, 4), Math.exp(-x / 2) * (1 + x / 2), 1e-13, "df 4 closed form")
// published critical values: upper-tail probability 0.05 and 0.01 (printed to three decimals, so the match is to about 1e-4)
const table: [number, number, number][] = [[1, 3.841, 0.05], [1, 6.635, 0.01], [10, 18.307, 0.05], [10, 23.209, 0.01], [30, 43.773, 0.05], [30, 50.892, 0.01], [100, 124.342, 0.05], [100, 135.807, 0.01]]
for (const [df, x, p] of table) near(chiSquareTail(x, df), p, 6e-5, `chi-square tail df ${df} x ${x}`)
assert.equal(gammaQ(3, 0), 1)

// covers
const lesson = makePicture()
assert.deepEqual(makeCover(3, SEED), lesson.px, "noise 3 is the lesson's picture")
assert.equal(makeCover(1).length, W * H * 3)
assert.ok(makeCover(0).every((v, i) => v === makeCover(0, 7)[i]), "no noise: the seed does not matter")
assert.ok(makeCover(1).every((v, i) => Math.abs(v - makeCover(0)[i]) <= 1))
assert.equal(makeSmooth().length, 4096)
assert.ok(makeSmooth().every((v) => v >= 0 && v <= 255))
console.log("smooth range", Math.min(...makeSmooth()), Math.max(...makeSmooth()), "lesson range", Math.min(...lesson.px), Math.max(...lesson.px))

// hiding
const bits = randomBits(200, 9)
assert.equal(bits.length, 200)
assert.ok(bits.some((b) => b) && bits.some((b) => !b))
const rep = replaceBits(lesson.px, bits)
assert.ok(rep.every((v, i) => v >> 1 === lesson.px[i] >> 1), "replacement changes only the last bit")
assert.ok(bits.every((b, i) => (rep[i] & 1) === b))
const mat = matchBits(lesson.px, bits, 3)
assert.ok(bits.every((b, i) => (mat[i] & 1) === b), "matching also gives the right last bits")
assert.ok(mat.every((v, i) => Math.abs(v - lesson.px[i]) <= 1))
assert.ok(mat.some((v, i) => v >> 1 !== lesson.px[i] >> 1), "matching can leave the pair")
assert.deepEqual(matchBits(lesson.px, bits, 3), mat, "matching is deterministic")
assert.deepEqual([matchValue(0, 1, false), matchValue(255, 0, true), matchValue(10, 1, true), matchValue(10, 1, false), matchValue(11, 1, true)], [1, 254, 11, 9, 11])
const ord = keyedOrder(lesson.px.length, KEY)
assert.equal(replaceBits(lesson.px, bits, ord).filter((v, i) => v !== lesson.px[i]).length > 50, true)
assert.ok(bits.every((b, i) => (replaceBits(lesson.px, bits, ord)[ord[i]] & 1) === b))

// pairs: a hand-made histogram, worked on paper. values 4 and 5 occur 6 and 2 times (mean 4: (6-4)^2/4 = 1), 8 and 9 occur 5 and 5 (0), 10 and 11 occur 3 and 5 (mean 4: 1/4)... and 12, 13 once each are left out.
const hand = [...Array(6).fill(4), ...Array(2).fill(5), ...Array(5).fill(8), ...Array(5).fill(9), ...Array(3).fill(10), ...Array(5).fill(11), 12, 13]
const ht = pairsTest(hand)
assert.equal(ht.bins, 3)
near(ht.chi2, 1 + 0 + 1 / 4 * 1, 1e-12, "hand-worked statistic")
assert.equal(ht.df, 2)
near(ht.p!, Math.exp(-1.25 / 2), 1e-12, "hand-worked p, two degrees of freedom")
assert.equal(histogram(hand)[4], 6)
assert.equal(pairsTest([1, 2, 3]).p, null)
// perfectly equal pairs give statistic 0 and p 1
const eq = [...Array(10).fill(20), ...Array(10).fill(21), ...Array(10).fill(30), ...Array(10).fill(31)]
assert.equal(pairsTest(eq).chi2, 0)
assert.equal(pairsTest(eq).p, 1)

// progressive and reach on an invented curve
assert.equal(reach([{ end: 10, test: { chi2: 0, df: 1, p: 0.9, bins: 2 } }, { end: 20, test: { chi2: 0, df: 1, p: null, bins: 1 } }, { end: 30, test: { chi2: 0, df: 1, p: 0.6, bins: 2 } }, { end: 40, test: { chi2: 0, df: 1, p: 0.1, bins: 2 } }, { end: 50, test: { chi2: 0, df: 1, p: 0.9, bins: 2 } }]), 30)

// relation and isolated
assert.deepEqual(isolated([0, 1, 0, 0, 0, 1, 1, 0], 8), [1])
assert.deepEqual(isolated([0, 1, 0, 1, 0, 1, 0, 1], 4), [1, 2, 5, 6])
assert.deepEqual(relation([2, 3, 4, 5, 6, 8], 0, 1), [1, 1])
const stego = embed(lesson.px, toBytes(MESSAGE))
console.log("speckles: clean", speckles(lesson.px), "MEET AT 6", speckles(stego), "keyed", speckles(embed(lesson.px, toBytes(MESSAGE), ord)))
assert.equal(speckles(lesson.px), 7)
assert.equal(speckles(stego), 11)
console.log("pairs on the lesson picture: clean", JSON.stringify(pairsTest(lesson.px)), "MEET AT 6", JSON.stringify(pairsTest(stego)))

// RS: a smooth picture gives about 0 clean and about the right share when random bits fill that share of the places
const sm = makeSmooth()
const spread = keyedOrder(sm.length, KEY)
for (const f of [0, 0.1, 0.25, 0.5, 1]) {
  const b = randomBits(Math.round(f * sm.length), 77)
  console.log("smooth, share", f, "RS replace", rsAnalysis(replaceBits(sm, b, spread)).p?.toFixed(3), "RS match", rsAnalysis(matchBits(sm, b, 5, spread)).p?.toFixed(3))
}
// RS on 30 smooth pictures, payload spread over the places: the mean is close to the truth, and one picture can be off by about 0.1 either way
const rsStats = (f: number, hide: (px: number[], b: number[], s: number) => number[]) => {
  const v: number[] = []
  for (let s = 1; s <= 30; s++) { const px = makeSmooth(s); const p = rsAnalysis(hide(px, randomBits(Math.round(f * px.length), s * 5 + 1), s)).p; if (p !== null) v.push(p) }
  const mean = v.reduce((a, b) => a + b, 0) / v.length
  return { mean, sd: Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length), n: v.length }
}
export const RS_STATS: Record<string, { mean: number; sd: number; n: number }> = {}
for (const f of [0, 0.1, 0.25, 0.5]) {
  const r = rsStats(f, (px, b) => replaceBits(px, b, spread)); RS_STATS["rep" + f] = r
  console.log("RS, 30 smooth pictures, true share", f, "replace: mean", r.mean.toFixed(3), "sd", r.sd.toFixed(3), "answers", r.n, "| matching mean", rsStats(f, (px, b, s) => matchBits(px, b, s, spread)).mean.toFixed(3))
  near(r.mean, f, 0.09, "RS mean near the truth")
}
assert.ok(Math.abs(rsStats(1, (px, b, s) => matchBits(px, b, s, spread)).mean) < 0.15, "RS does not see matching")

// ---- measured over 200 covers ----
const N = 200
const fractions = [0.02, 0.0625, 0.125, 0.25, 0.5, 1]
const pct = (v: number) => (v * 100).toFixed(0) + "%"
type Row = { name: string; limit: number; clean: (s: number) => number; stego: (s: number, f: number) => number }
const nOf = (id: keyof typeof COVERS) => COVERS[id].make(1).length
const quiet = (s: number) => COVERS.quiet.make(s)
const maxP = (px: number[]) => Math.max(...progressive(px).map((w) => w.test.p ?? 0))
const rsScore = (px: number[], ch: number) => { const p = rsAnalysis(px, ch).p; return p === null ? 1 : p } // no root counts as "a lot"
const rows: Row[] = [
  { limit: LIMIT.pairs, name: "pairs scan, quiet picture, replace, from the top", clean: (s) => maxP(quiet(s)), stego: (s, f) => maxP(replaceBits(quiet(s), randomBits(Math.round(f * nOf("quiet")), s * 7 + 1))) },
  { limit: LIMIT.pairs, name: "pairs scan, quiet picture, matching, from the top", clean: (s) => maxP(quiet(s)), stego: (s, f) => maxP(matchBits(quiet(s), randomBits(Math.round(f * nOf("quiet")), s * 7 + 1), s)) },
  { limit: LIMIT.pairs, name: "pairs scan, lesson picture, replace, from the top", clean: (s) => maxP(COVERS.lesson.make(s)), stego: (s, f) => maxP(replaceBits(COVERS.lesson.make(s), randomBits(Math.round(f * nOf("lesson")), s * 7 + 1))) },
  { limit: LIMIT.rs, name: "RS, smooth grey, replace, spread", clean: (s) => rsScore(COVERS.smooth.make(s), 1), stego: (s, f) => rsScore(replaceBits(COVERS.smooth.make(s), randomBits(Math.round(f * nOf("smooth")), s * 7 + 1), spread), 1) },
  { limit: LIMIT.rs, name: "RS, smooth grey, matching, spread", clean: (s) => rsScore(COVERS.smooth.make(s), 1), stego: (s, f) => rsScore(matchBits(COVERS.smooth.make(s), randomBits(Math.round(f * nOf("smooth")), s * 7 + 1), s, spread), 1) },
  { limit: LIMIT.rs, name: "RS, lesson picture, replace, spread", clean: (s) => rsScore(COVERS.lesson.make(s), 3), stego: (s, f) => rsScore(replaceBits(COVERS.lesson.make(s), randomBits(Math.round(f * nOf("lesson")), s * 7 + 1), keyedOrder(nOf("lesson"), KEY)), 3) },
  { limit: LIMIT.speckles, name: "speckles, lesson picture, replace, from the top", clean: (s) => speckles(COVERS.lesson.make(s)), stego: (s, f) => speckles(replaceBits(COVERS.lesson.make(s), randomBits(Math.round(f * nOf("lesson")), s * 7 + 1))) },
  { limit: LIMIT.speckles, name: "speckles, lesson picture, matching, from the top", clean: (s) => speckles(COVERS.lesson.make(s)), stego: (s, f) => speckles(matchBits(COVERS.lesson.make(s), randomBits(Math.round(f * nOf("lesson")), s * 7 + 1), s)) },
]
console.log("alarm rule per detector; first the share of clean pictures flagged, then the share of stego pictures flagged at each payload (share of the values):", fractions.map(pct).join(" "), "of", N, "covers each")
export const RATES: Record<string, { clean: number; stego: number[] }> = {}
for (const r of rows) {
  const clean = alarmRate(Array.from({ length: N }, (_, i) => r.clean(i + 1)), r.limit)
  const stego = fractions.map((f) => alarmRate(Array.from({ length: N }, (_, i) => r.stego(i + 1, f)), r.limit))
  RATES[r.name] = { clean, stego }
  console.log(r.name.padEnd(52), "clean", pct(clean).padStart(4), "|", stego.map((v) => pct(v).padStart(5)).join(" "))
}

// the edge of a message found by the pairs scan, quiet picture
console.log("reach of the pairs scan, quiet picture, payload from the top:")
for (const f of [0.125, 0.25, 0.5, 0.75]) {
  const px = replaceBits(COVERS.quiet.make(), randomBits(Math.round(f * 4608), 3))
  console.log("  true", Math.round(f * 4608), "bits, scan says", reach(progressive(px)))
}
// base rate: why one alarm proves little
const [prev, tpr, fpr] = [1 / 10000, 0.95, 0.01]
console.log("base rate: of all alarms, share that are real", ((prev * tpr) / (prev * tpr + (1 - prev) * fpr) * 100).toFixed(2) + "%")
console.log("detect.check: ok")
// the table printed in the lesson (whole percents), so the prose cannot drift from the code
const LESSON_TABLE: Record<string, [number, number[]]> = {
  "pairs scan, quiet picture, replace, from the top": [0, [0, 82, 96, 100, 100, 100]],
  "pairs scan, quiet picture, matching, from the top": [0, [0, 1, 2, 8, 14, 16]],
  "pairs scan, lesson picture, replace, from the top": [66, [66, 97, 100, 100, 100, 100]],
  "RS, smooth grey, replace, spread": [4, [8, 17, 43, 97, 100, 100]],
  "RS, smooth grey, matching, spread": [4, [6, 3, 4, 3, 2, 3]],
  "RS, lesson picture, replace, spread": [100, [100, 100, 100, 100, 100, 100]],
  "speckles, lesson picture, replace, from the top": [0, [100, 100, 100, 100, 100, 100]],
  "speckles, lesson picture, matching, from the top": [0, [100, 100, 100, 100, 100, 100]],
}
for (const [k, [c, s]] of Object.entries(LESSON_TABLE)) {
  assert.equal(Math.round(RATES[k].clean * 100), c, k)
  assert.deepEqual(RATES[k].stego.map((v) => Math.round(v * 100)), s, k)
}
