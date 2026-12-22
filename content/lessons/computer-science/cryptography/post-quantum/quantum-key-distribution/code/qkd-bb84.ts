// A classical simulation of BB84 on an ordinary computer. There is no quantum hardware here: a "photon" is two numbers (bit, basis)
// and the quantum rule is a coin. Same seed, same output. Node built-ins only.
const SEED = 20261240
const PHOTONS = 2000
const SAMPLE = 200 // kept bits Alice and Bob read out loud to each other, and then throw away
const LIMIT = 110 // abort above 110 per thousand (11%)

// @step rng
function makeRng(seed: number): () => number {
  let x = seed >>> 0
  return () => {
    x = (x ^ (x << 13)) >>> 0 // @note Marsaglia's xorshift32: three shift-and-XOR moves on a 32-bit number. Fine for a simulation, never for keys.
    x = (x ^ (x >>> 17)) >>> 0
    x = (x ^ (x << 5)) >>> 0
    return x >>> 31 // @note Keep the top bit: one fair coin per call.
  }
}
// @end

// @step measure
function measure(bit: number, prepBasis: number, measBasis: number, flip: number): number {
  return prepBasis === measBasis ? bit : flip // @note Right basis: the bit comes out. Wrong basis: the photon gives a coin flip and the old bit is gone.
}
// @end

// @step run
function run(eve: boolean): { alice: number[]; bob: number[] } {
  const coin = makeRng(SEED)
  const alice: number[] = []
  const bob: number[] = []
  for (let i = 0; i < PHOTONS; i++) {
    const [aBit, aBasis, eBasis, bBasis, eFlip, bFlip] = [coin(), coin(), coin(), coin(), coin(), coin()] // @note Six draws every time, so Eve on or off sees the very same photons.
    let bit = aBit
    let basis = aBasis
    if (eve) {
      bit = measure(bit, basis, eBasis, eFlip) // @note Eve measures, in a basis she guesses.
      basis = eBasis // @note She resends a new photon in the basis she used.
    }
    const got = measure(bit, basis, bBasis, bFlip)
    if (aBasis === bBasis) { alice.push(aBit); bob.push(got) } // @note Sifting: Alice and Bob announce bases (never bits) and keep the positions where they match.
  }
  return { alice, bob }
}
// @end

// @step check
function decide(alice: number[], bob: number[]): string {
  let errors = 0
  for (let i = 0; i < SAMPLE; i++) if (alice[i] !== bob[i]) errors++ // @note Compare the first SAMPLE kept bits out loud. These bits are now public and are dropped.
  const pm = Math.floor((errors * 1000) / SAMPLE)
  return `sample errors ${errors} of ${SAMPLE} (${Math.floor(pm / 10)}.${pm % 10}%): ${pm <= LIMIT ? "keep" : "abort"}` // @note Above the limit, assume someone listened and throw everything away.
}
// @end

for (const eve of [false, true]) {
  const { alice, bob } = run(eve)
  let errors = 0
  for (let i = 0; i < alice.length; i++) if (alice[i] !== bob[i]) errors++
  const pm = Math.floor((errors * 1000) / alice.length)
  console.log(`${eve ? "with Eve   " : "without Eve"}: kept ${alice.length} of ${PHOTONS}, wrong ${errors} (${Math.floor(pm / 10)}.${pm % 10}%)`)
  console.log(`              ${decide(alice, bob)}`)
}
