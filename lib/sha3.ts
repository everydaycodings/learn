// SHA-3 (FIPS 202) built from the Keccak-f[1600] permutation, written to be read. Also a tiny toy sponge for teaching.
// A lane is 64 bits, held as a BigInt. The state is 25 lanes, lane (x, y) at index x + 5y.
export type Lanes = bigint[]
export type StepName = "theta" | "rho" | "pi" | "chi" | "iota"
export const STEPS: StepName[] = ["theta", "rho", "pi", "chi", "iota"]

export const MASK64 = (1n << 64n) - 1n
export const rotl64 = (x: bigint, n: number): bigint => { const k = ((n % 64) + 64) % 64; return k === 0 ? x : ((x << BigInt(k)) | (x >> BigInt(64 - k))) & MASK64 }
export const popcount = (x: bigint) => { let n = 0; for (; x; x >>= 1n) n += Number(x & 1n); return n }

// Rotation amounts for rho, FIPS 202 algorithm 2: walk (x, y) -> (y, 2x + 3y) and add 1, 2, 3 ... to the offset.
export const RHO: number[] = (() => {
  const r = new Array<number>(25).fill(0)
  let [x, y] = [1, 0]
  for (let t = 0; t < 24; t++) { r[x + 5 * y] = (((t + 1) * (t + 2)) / 2) % 64; [x, y] = [y, (2 * x + 3 * y) % 5] }
  return r
})()

// Round constants for iota, FIPS 202 algorithm 5: a 8-bit shift register supplies bit 2^j - 1 of each constant.
const lfsr = (t: number): number => {
  let R = [1, 0, 0, 0, 0, 0, 0, 0]
  for (let i = 0; i < t % 255; i++) { const top = R[7]; R = [0, ...R.slice(0, 7)]; if (top) { R[0] ^= 1; R[4] ^= 1; R[5] ^= 1; R[6] ^= 1 } }
  return R[0]
}
export const RC: bigint[] = Array.from({ length: 24 }, (_, ir) => { let c = 0n; for (let j = 0; j < 7; j++) if (lfsr(j + 7 * ir)) c |= 1n << BigInt((1 << j) - 1); return c })

// The five steps. Each takes a state and returns a new one.
export const theta = (a: Lanes): Lanes => {
  const c = [0, 1, 2, 3, 4].map((x) => a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20]) // parity of each column
  const d = [0, 1, 2, 3, 4].map((x) => c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1))
  return a.map((l, i) => l ^ d[i % 5])
}
export const rho = (a: Lanes): Lanes => a.map((l, i) => rotl64(l, RHO[i]))
export const pi = (a: Lanes): Lanes => { const b = new Array<bigint>(25); for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) b[y + 5 * ((2 * x + 3 * y) % 5)] = a[x + 5 * y]; return b }
export const chi = (a: Lanes): Lanes => a.map((l, i) => { const x = i % 5, row = i - x; return l ^ (~a[row + ((x + 1) % 5)] & MASK64 & a[row + ((x + 2) % 5)]) })
export const iota = (a: Lanes, ir: number): Lanes => a.map((l, i) => (i === 0 ? l ^ RC[ir] : l))

const STEP_FN: Record<StepName, (a: Lanes, ir: number) => Lanes> = { theta, rho, pi, chi, iota }
/** One round. `skip` leaves out steps, to see what each one is for. */
export const round = (a: Lanes, ir: number, skip: readonly StepName[] = []): Lanes => STEPS.reduce((s, n) => (skip.includes(n) ? s : STEP_FN[n](s, ir)), a)
/** The state after every step of one round, for figures. */
export const roundSteps = (a: Lanes, ir: number) => { const t = theta(a), r = rho(t), p = pi(r), c = chi(p), i = iota(c, ir); return { theta: t, rho: r, pi: p, chi: c, iota: i } }
/** Keccak-f[1600]: 24 rounds. `onRound` sees the state after each one. */
export const keccakF = (a: Lanes, skip: readonly StepName[] = [], onRound?: (s: Lanes, ir: number) => void): Lanes => {
  for (let ir = 0; ir < 24; ir++) { a = round(a, ir, skip); onRound?.(a, ir) }
  return a
}

// Bytes <-> lanes: lane i is bytes 8i .. 8i + 7, least significant byte first.
export const zeroState = (): Lanes => new Array<bigint>(25).fill(0n)
export const xorBytes = (a: Lanes, bytes: number[]): Lanes => { const s = a.slice(); bytes.forEach((b, i) => { s[i >> 3] ^= BigInt(b) << BigInt(8 * (i & 7)) }); return s }
export const stateBytes = (a: Lanes, n: number): number[] => Array.from({ length: n }, (_, i) => Number((a[i >> 3] >> BigInt(8 * (i & 7))) & 0xffn))
export const laneHex = (l: bigint) => l.toString(16).padStart(16, "0")
export const toHex = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
export const fromText = (s: string) => Array.from(new TextEncoder().encode(s))
export const bitDiff = (a: number[], b: number[]) => a.reduce((n, x, i) => n + popcount(BigInt(x ^ b[i])), 0)

/** Padding: the message, the domain bits (suffix byte), zeros, and a last 0x80. When one byte is left they share it. */
export const pad = (msg: number[], rate: number, suffix: number): number[] => {
  const q = rate - (msg.length % rate)
  return q === 1 ? [...msg, suffix | 0x80] : [...msg, suffix, ...new Array<number>(q - 2).fill(0), 0x80]
}

export type Block = { block: number[]; absorbed: Lanes; rounds: Lanes[]; after: Lanes }
/** The whole sponge, keeping the state after each step for figures. */
export function trace(msg: number[], rate: number, suffix: number, outLen: number, skip: readonly StepName[] = []) {
  const padded = pad(msg, rate, suffix)
  let s = zeroState()
  const blocks: Block[] = []
  for (let o = 0; o < padded.length; o += rate) {
    const block = padded.slice(o, o + rate), absorbed = xorBytes(s, block), rounds: Lanes[] = []
    s = keccakF(absorbed, skip, (st) => rounds.push(st))
    blocks.push({ block, absorbed, rounds, after: s })
  }
  const out: number[] = []
  for (;;) { out.push(...stateBytes(s, rate)); if (out.length >= outLen) break; s = keccakF(s, skip) }
  return { padded, blocks, digest: out.slice(0, outLen) }
}
export const sponge = (msg: number[], rate: number, suffix: number, outLen: number, skip: readonly StepName[] = []) => trace(msg, rate, suffix, outLen, skip).digest

export const SHA3_SUFFIX = 0x06 // bits 01 then the first pad bit
export const SHAKE_SUFFIX = 0x1f // bits 1111 then the first pad bit
export const KECCAK_SUFFIX = 0x01 // the original Keccak: only the first pad bit
export const sha3_224 = (m: number[]) => sponge(m, 144, SHA3_SUFFIX, 28)
export const sha3_256 = (m: number[]) => sponge(m, 136, SHA3_SUFFIX, 32)
export const sha3_384 = (m: number[]) => sponge(m, 104, SHA3_SUFFIX, 48)
export const sha3_512 = (m: number[]) => sponge(m, 72, SHA3_SUFFIX, 64)
export const shake128 = (m: number[], n: number) => sponge(m, 168, SHAKE_SUFFIX, n)
export const shake256 = (m: number[], n: number) => sponge(m, 136, SHAKE_SUFFIX, n)
export const keccak256 = (m: number[]) => sponge(m, 136, KECCAK_SUFFIX, 32)

/** The members of the family. Strengths in bits follow FIPS 202 table 4: collision min(out/2, c/2), preimage min(out, c/2). */
export const FAMILY = [
  { name: "SHA3-224", rate: 1152, out: 224, suffix: SHA3_SUFFIX },
  { name: "SHA3-256", rate: 1088, out: 256, suffix: SHA3_SUFFIX },
  { name: "SHA3-384", rate: 832, out: 384, suffix: SHA3_SUFFIX },
  { name: "SHA3-512", rate: 576, out: 512, suffix: SHA3_SUFFIX },
  { name: "SHAKE128", rate: 1344, out: 0, suffix: SHAKE_SUFFIX },
  { name: "SHAKE256", rate: 1088, out: 0, suffix: SHAKE_SUFFIX },
].map((f) => { const capacity = 1600 - f.rate; return { ...f, capacity, collision: f.out ? Math.min(f.out / 2, capacity / 2) : capacity / 2, preimage: f.out ? Math.min(f.out, capacity / 2) : capacity / 2 } })

// ---- Measurements used by the figures and the lab -------------------------------------------------------------------

/** Small deterministic generator, so a figure shows the same numbers on every load. */
export const prng = (seed: number) => { let s = seed >>> 0; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s } }
export const randomState = (next: () => number): Lanes => Array.from({ length: 25 }, () => (BigInt(next()) << 32n) | BigInt(next()))
const flip = (a: Lanes, bit: number): Lanes => { const s = a.slice(); s[bit >> 6] ^= 1n << BigInt(bit & 63); return s }
const dist = (a: Lanes, b: Lanes) => a.reduce((n, l, i) => n + popcount(l ^ b[i]), 0)

/** Mean number of the 1600 bits that differ after each round, when one input bit is flipped. Index 0 is after round 1. */
export function spread(skip: readonly StepName[], samples = 24): number[] {
  const next = prng(12345), tot = new Array<number>(24).fill(0)
  for (let k = 0; k < samples; k++) {
    const a = randomState(next), b = flip(a, next() % 1600), A: Lanes[] = [], B: Lanes[] = []
    keccakF(a, skip, (s) => A.push(s)); keccakF(b, skip, (s) => B.push(s))
    for (let r = 0; r < 24; r++) tot[r] += dist(A[r], B[r])
  }
  return tot.map((t) => Math.round((t / samples) * 10) / 10)
}
/** Is f(a) ^ f(b) ^ f(a ^ b) ^ f(0) always 0? True exactly when the permutation is affine: only XORs and a constant. */
export function isAffine(skip: readonly StepName[], samples = 8): boolean {
  const next = prng(777), xor = (p: Lanes, q: Lanes) => p.map((l, i) => l ^ q[i]), f0 = keccakF(zeroState(), skip)
  for (let k = 0; k < samples; k++) {
    const a = randomState(next), b = randomState(next)
    if (xor(xor(keccakF(a, skip), keccakF(b, skip)), xor(keccakF(xor(a, b), skip), f0)).some((l) => l !== 0n)) return false
  }
  return true
}
/** Does turning every lane one place round give the same result as turning the answer one place round? */
export function isRotationSymmetric(skip: readonly StepName[], samples = 4): boolean {
  const next = prng(4242), turn = (a: Lanes) => a.map((l) => rotl64(l, 1))
  for (let k = 0; k < samples; k++) { const a = randomState(next); if (keccakF(turn(a), skip).some((l, i) => l !== turn(keccakF(a, skip))[i])) return false }
  return true
}

// ---- The tiny sponge: 16-bit state, 8 bits of rate, 8 bits of capacity. A toy: do not use. -------------------------------
// The state is four rows of four bits (a row is one hex digit). Rate = the top two rows, capacity = the bottom two.
export const TOY_SBOX = [0xc, 0x5, 0x6, 0xb, 0x9, 0x0, 0xa, 0xd, 0x3, 0xe, 0xf, 0x8, 0x4, 0x7, 0x1, 0x2] // from PRESENT, a published 4-bit table
export const TOY_RC = [0x3141, 0x5926, 0x5358, 0x9793] // the digits of pi, so nothing is hidden in them
export const toyXor = (s: number, c: number) => s ^ c
export const toySub = (s: number) => TOY_SBOX.reduce((acc, _, i) => acc | (TOY_SBOX[(s >> (12 - 4 * i)) & 15] << (12 - 4 * i)), 0)
export const toyTurn = (s: number) => { let t = 0; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if ((s >> (15 - (4 * r + c))) & 1) t |= 1 << (15 - (4 * c + r)); return t } // swap rows and columns
export const toyRound = (s: number, i: number) => toyTurn(toySub(toyXor(s, TOY_RC[i])))
export const toyStir = (s: number) => TOY_RC.reduce((acc, _, i) => toyRound(acc, i), s)
export type ToyStep = { label: string; state: number; kind: "start" | "soak" | "stir" | "squeeze"; out: number[] }
/** Every state the toy goes through for a message: soak one byte, stir, ..., then the padding byte 0x81, then squeeze 3 bytes. */
export function toyTrace(msg: number[], outBytes = 3): ToyStep[] {
  let s = 0
  const steps: ToyStep[] = [{ label: "Empty", state: 0, kind: "start", out: [] }]
  const blocks = [...msg, 0x81]
  blocks.forEach((b, i) => {
    s ^= b << 8; steps.push({ label: i < msg.length ? `Soak byte ${i + 1}` : "Soak the padding byte 0x81", state: s, kind: "soak", out: [] })
    s = toyStir(s); steps.push({ label: "Stir", state: s, kind: "stir", out: [] })
  })
  const out: number[] = []
  for (let i = 0; i < outBytes; i++) {
    out.push(s >> 8); steps.push({ label: `Squeeze byte ${i + 1}`, state: s, kind: "squeeze", out: out.slice() })
    if (i < outBytes - 1) { s = toyStir(s); steps.push({ label: "Stir", state: s, kind: "stir", out: out.slice() }) }
  }
  return steps
}
export const toyHash = (msg: number[], outBytes = 3): number[] => toyTrace(msg, outBytes).at(-1)!.out
/** The state after soaking and stirring every block of `msg` and its padding, before any squeeze. */
export const toyState = (msg: number[]): number => { let s = 0; for (const b of [...msg, 0x81]) s = toyStir(s ^ (b << 8)); return s }
