// BB84 on an ordinary computer: a classical simulation of the photons, not a quantum device. Every number in the lesson comes from here.
// Two bases: 0 is "+" (horizontal or vertical photon), 1 is "×" (the two diagonals). A bit is 0 or 1 in either basis.
export type Bit = 0 | 1
export type Basis = 0 | 1

export const SEED = 20261240
export const PHOTONS = 2000
export const LIMIT_PERMILLE = 110 // abort when the sampled error rate is above 11%: the zero point of the Shor-Preskill key rate

export const BASIS_NAME = ["+", "×"] as const
// The photon's angle for (basis, bit): + gives 0° and 90°, × gives 45° and 135°.
export const angle = (basis: Basis, bit: Bit) => (basis === 0 ? (bit === 0 ? 0 : 90) : bit === 0 ? 45 : 135)

// Marsaglia's xorshift32 (shifts 13, 17, 5), see "Xorshift RNGs", Journal of Statistical Software 8(14), 2003. Seed 1 gives 270369 first.
export function rng(seed: number): () => number {
  let x = seed >>> 0
  return () => {
    x = (x ^ (x << 13)) >>> 0
    x = (x ^ (x >>> 17)) >>> 0
    x = (x ^ (x << 5)) >>> 0
    return x
  }
}
export const coin = (next: () => number): Bit => (next() >>> 31) as Bit

// Measuring a photon prepared in prepBasis with a detector set to measBasis. Same basis: the bit comes out. Other basis: a fair coin decides.
export const measure = (bit: Bit, prepBasis: Basis, measBasis: Basis, flip: Bit): Bit => (prepBasis === measBasis ? bit : flip)

export type Photon = { aBit: Bit; aBasis: Basis; eBasis: Basis; bBasis: Basis; eFlip: Bit; bFlip: Bit }
// Six draws per photon, always in this order, so the same seed gives the same photons whether or not Eve listens.
export function photons(seed: number, n: number): Photon[] {
  const next = rng(seed)
  const out: Photon[] = []
  for (let i = 0; i < n; i++) out.push({ aBit: coin(next), aBasis: coin(next), eBasis: coin(next), bBasis: coin(next), eFlip: coin(next), bFlip: coin(next) })
  return out
}

// What Bob reads, and what Eve read (null if she did not look). Eve measures in eBasis and resends a fresh photon in that basis.
export function send(p: Photon, eve: boolean): { bob: Bit; eve: Bit | null } {
  if (!eve) return { bob: measure(p.aBit, p.aBasis, p.bBasis, p.bFlip), eve: null }
  const e = measure(p.aBit, p.aBasis, p.eBasis, p.eFlip)
  return { bob: measure(e, p.eBasis, p.bBasis, p.bFlip), eve: e }
}

export const sift = (bits: number[], aBases: number[], bBases: number[]) => bits.filter((_, i) => aBases[i] === bBases[i])
export const countErrors = (a: number[], b: number[]) => a.reduce((n, x, i) => n + (x !== b[i] ? 1 : 0), 0)
export const permille = (errors: number, total: number) => (total === 0 ? 0 : Math.floor((errors * 1000) / total))
export const percent = (pm: number) => `${Math.floor(pm / 10)}.${pm % 10}%`
export const decide = (errors: number, sample: number, limit: number) => (sample > 0 && permille(errors, sample) <= limit ? "keep" : "abort")

// Intercept-resend for one photon with every random value given: what Bob reads.
export const interceptResend = (bit: Bit, aBasis: Basis, eBasis: Basis, bBasis: Basis, eFlip: Bit, bFlip: Bit): Bit =>
  measure(measure(bit, aBasis, eBasis, eFlip), eBasis, bBasis, bFlip)

export type Run = { sent: number; kept: number; errors: number; aKey: Bit[]; bKey: Bit[]; eveRight: number; eveSeen: number }
// Eve intercepts photon i when i is in the first `fraction` of every 100 photons (fraction in percent): a fixed, repeatable pattern.
export function run(seed: number, n: number, evePercent: number): Run {
  const ps = photons(seed, n)
  const aKey: Bit[] = []
  const bKey: Bit[] = []
  let eveRight = 0
  let eveSeen = 0
  ps.forEach((p, i) => {
    const eve = i % 100 < evePercent
    const r = send(p, eve)
    if (p.aBasis !== p.bBasis) return
    aKey.push(p.aBit)
    bKey.push(r.bob)
    if (eve) { eveSeen++; if (p.eBasis === p.aBasis) eveRight++ }
  })
  return { sent: n, kept: aKey.length, errors: countErrors(aKey, bKey), aKey, bKey, eveRight, eveSeen }
}

// Exact probability that a kept bit is wrong when Eve intercepts every photon, by listing all 16 cases of (Alice basis = Bob basis, Eve basis, Eve coin, Bob coin).
export function exactErrorWithEve(): { wrong: number; cases: number } {
  let wrong = 0
  let cases = 0
  for (const basis of [0, 1] as Basis[]) for (const eB of [0, 1] as Basis[]) for (const ef of [0, 1] as Bit[]) for (const bf of [0, 1] as Bit[]) {
    cases++
    if (interceptResend(0, basis, eB, basis, ef, bf) !== 0) wrong++
  }
  return { wrong, cases }
}
export const hex = (bits: number[]) => bits.join("")
