// Schnorr's proof of knowing a secret, written to be read. Every number in the zero-knowledge lesson comes from here.
// Sources: RFC 8235 (Schnorr NIZK proof, section 2) for the three messages and the hash rules, RFC 3526 section 3 for the 2048-bit group.
// All numbers are BigInt, so the same code runs the toy group (p = 23) and the real one (p has 2048 bits).
import { fromText, sha256, toHex, type Bytes } from "./sha256.ts"

export type Group = { p: bigint; q: bigint; g: bigint }

// --- the running example: a group with 11 elements -----------------------------------------------------
// p = 23 is prime, q = 11 divides p - 1 = 22, and g = 4 has order 11: 4^11 mod 23 = 1.
export const TOY: Group = { p: 23n, q: 11n, g: 4n }
export const X = 7n // the secret, which only the prover knows
export const R = 5n // the prover's one-time number in the lesson's round
export const C = 3n // the verifier's challenge in the lesson's round
export const MESSAGE = "hello"

// --- the real group: RFC 3526 group 14 ---------------------------------------------------------------------
// p = 2^2048 - 2^1984 - 1 + 2^64 * (floor(2^1918 pi) + 124476). It is a safe prime: q = (p - 1) / 2 is prime too.
// g = 2 generates the subgroup of order q, because p is 7 modulo 8.
export const P2048_HEX = "ffffffffffffffffc90fdaa22168c234c4c6628b80dc1cd129024e088a67cc74020bbea63b139b22514a08798e3404ddef9519b3cd3a431b302b0a6df25f14374fe1356d6d51c245e485b576625e7ec6f44c42e9a637ed6b0bff5cb6f406b7edee386bfb5a899fa5ae9f24117c4b1fe649286651ece45b3dc2007cb8a163bf0598da48361c55d39a69163fa8fd24cf5f83655d23dca3ad961c62f356208552bb9ed529077096966d670c354e4abc9804f1746c08ca18217c32905e462e36ce3be39e772c180e86039b2783a2ec07a28fb5c55df06f4c52c9de2bcbf6955817183995497cea956ae515d2261898fa051015728e5a8aacaa68ffffffffffffffff"
const P2048 = BigInt("0x" + P2048_HEX)
export const REAL: Group = { p: P2048, q: (P2048 - 1n) / 2n, g: 2n }

// --- modular arithmetic ------------------------------------------------------------------------------------
export const mod = (a: bigint, m: bigint) => ((a % m) + m) % m
export function powMod(base: bigint, exp: bigint, m: bigint): bigint {
  let result = 1n
  let b = mod(base, m)
  for (let e = exp; e > 0n; e >>= 1n) {
    if (e & 1n) result = (result * b) % m
    b = (b * b) % m
  }
  return result
}
/** The inverse of a modulo a prime m: the number that multiplies with a to give 1. */
export const inverse = (a: bigint, m: bigint) => powMod(mod(a, m), m - 2n, m)

// --- the three messages ---------------------------------------------------------------------------------------
export const publicKey = (G: Group, x: bigint) => powMod(G.g, x, G.p)
/** Message 1, from the prover: t = g^r. */
export const commit = (G: Group, r: bigint) => powMod(G.g, r, G.p)
/** Message 3, from the prover: s = r + c * x, counted on a clock with q hours. */
export const respond = (G: Group, r: bigint, c: bigint, x: bigint) => mod(r + c * x, G.q)

/** Is a an element of the subgroup, that is 1 <= a < p and a^q = 1? */
export const inSubgroup = (G: Group, a: bigint) => a >= 1n && a < G.p && powMod(a, G.q, G.p) === 1n

export type Verdict = { ok: boolean; reason: string }
/** The verifier's check: g^s = t * y^c, after checking that every number is in its range. */
export function verify(G: Group, y: bigint, t: bigint, c: bigint, s: bigint): Verdict {
  if (!inSubgroup(G, y) || y === 1n) return { ok: false, reason: "public key is not a proper group element" }
  if (!inSubgroup(G, t)) return { ok: false, reason: "commitment is not a group element" }
  if (c < 0n || c >= G.q) return { ok: false, reason: "challenge out of range" }
  if (s < 0n || s >= G.q) return { ok: false, reason: "response out of range" }
  return powMod(G.g, s, G.p) === (t * powMod(y, c, G.p)) % G.p ? { ok: true, reason: "g^s equals t * y^c" } : { ok: false, reason: "g^s differs from t * y^c" }
}

// --- zero knowledge: the simulator, which has no secret -------------------------------------------------------
/** Pick c and s first, then work out the t that makes the check pass: t = g^s * y^(-c). */
export const simulate = (G: Group, y: bigint, c: bigint, s: bigint) => (powMod(G.g, s, G.p) * powMod(y, mod(-c, G.q), G.p)) % G.p

/** Every transcript (t, c, s) an honest prover makes: one for each choice of r and c. */
export function honestTranscripts(G: Group, x: bigint) {
  const out: [bigint, bigint, bigint][] = []
  for (let r = 0n; r < G.q; r++) for (let c = 0n; c < G.q; c++) out.push([commit(G, r), c, respond(G, r, c, x)])
  return out
}
/** Every transcript the simulator makes: one for each choice of c and s. It never reads x. */
export function simulatedTranscripts(G: Group, y: bigint) {
  const out: [bigint, bigint, bigint][] = []
  for (let c = 0n; c < G.q; c++) for (let s = 0n; s < G.q; s++) out.push([simulate(G, y, c, s), c, s])
  return out
}
export const tripleKey = (t: [bigint, bigint, bigint]) => t.join(",")

// --- soundness: two answers to one commitment give the secret away ---------------------------------------------
/** From (c1, s1) and (c2, s2) for the same t: s1 - s2 = (c1 - c2) * x, so x = (s1 - s2) / (c1 - c2) on the q-clock. */
export const extract = (G: Group, c1: bigint, s1: bigint, c2: bigint, s2: bigint) => mod((s1 - s2) * inverse(c1 - c2, G.q), G.q)

/** A cheater who has fixed t and one response s0 before hearing c: the challenges that response survives. */
export const cheaterSurvives = (G: Group, y: bigint, t: bigint, s0: bigint) => {
  const ok: bigint[] = []
  for (let c = 0n; c < G.q; c++) if (verify(G, y, t, c, s0).ok) ok.push(c)
  return ok
}

/** The slow way to find x from y by trying every exponent. Fine for q = 11, hopeless for q with 617 digits. */
export function bruteForceLog(G: Group, y: bigint) {
  for (let x = 0n; x < G.q; x++) if (powMod(G.g, x, G.p) === y) return x
  return -1n
}
/** The powers g^0, g^1, ... g^(q-1). They repeat after q steps. */
export const powers = (G: Group) => Array.from({ length: Number(G.q) }, (_, i) => powMod(G.g, BigInt(i), G.p))

// --- Fiat-Shamir: the hash plays the verifier ---------------------------------------------------------------
const width = (G: Group) => Math.ceil(G.p.toString(2).length / 8)
function be(n: bigint, len: number): Bytes {
  const out: Bytes = []
  for (let i = len - 1; i >= 0; i--) out.push(Number((n >> BigInt(8 * i)) & 255n))
  return out
}
/** RFC 8235 section 2.3: hash g, t, y and the message, each with its length in front as 4 bytes. Returned as hex text. */
export function challengeHex(G: Group, y: bigint, t: bigint, message: string): string {
  const items: Bytes[] = [be(G.g, width(G)), be(t, width(G)), be(y, width(G)), fromText(message)]
  const bytes = items.flatMap((it) => [...be(BigInt(it.length), 4), ...it])
  return toHex(sha256(bytes))
}
/** The hash read as a number, mod q. */
export const challenge = (G: Group, y: bigint, t: bigint, message: string): bigint => BigInt("0x" + challengeHex(G, y, t, message)) % G.q
/** A mistake: the challenge hashes only the message, so t and y are not bound into it. */
export const weakChallenge = (G: Group, message: string) => BigInt("0x" + toHex(sha256(fromText(message)))) % G.q

export type Proof = { t: bigint; s: bigint }
export function prove(G: Group, x: bigint, message: string, r: bigint): Proof {
  const t = commit(G, r)
  const c = challenge(G, publicKey(G, x), t, message)
  return { t, s: respond(G, r, c, x) }
}
export function verifyProof(G: Group, y: bigint, proof: Proof, message: string): Verdict {
  const c = challenge(G, y, proof.t, message)
  return verify(G, y, proof.t, c, proof.s)
}
/** The forgery against the weak challenge: no secret, yet it passes. */
export function forgeWeak(G: Group, y: bigint, message: string, s: bigint): Proof {
  return { t: simulate(G, y, weakChallenge(G, message), s), s }
}
export function verifyWeak(G: Group, y: bigint, proof: Proof, message: string): Verdict {
  return verify(G, y, proof.t, weakChallenge(G, message), proof.s)
}

// --- secure randomness for the real group --------------------------------------------------------------------
/** A uniform number in 1..q-1: 64 spare bits are drawn before reducing, so the bias is below 2^-64. */
export function randomScalar(G: Group, fill: (b: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): bigint {
  const bytes = fill(new Uint8Array(Math.ceil(G.q.toString(2).length / 8) + 8))
  let n = 0n
  for (const b of bytes) n = (n << 8n) | BigInt(b)
  return (n % (G.q - 1n)) + 1n
}

export function isProbablePrime(n: bigint, rounds = 12): boolean {
  if (n < 2n) return false
  for (const sp of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    if (n === sp) return true
    if (n % sp === 0n) return false
  }
  let d = n - 1n
  let k = 0
  while ((d & 1n) === 0n) { d >>= 1n; k++ }
  const bases = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n].slice(0, rounds)
  for (const a of bases) {
    let x = powMod(a, d, n)
    if (x === 1n || x === n - 1n) continue
    let composite = true
    for (let i = 1; i < k; i++) {
      x = (x * x) % n
      if (x === n - 1n) { composite = false; break }
    }
    if (composite) return false
  }
  return true
}
