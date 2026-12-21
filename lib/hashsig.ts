// Hash-based signatures, written to be read. Every number in the hash signatures lesson comes from here.
// Lamport one-time signatures, Winternitz chains, a Merkle tree of one-time keys, and the SLH-DSA sizes from FIPS 205.
// SHA-256 comes from lib/sha256.ts. Secrets are derived from a seed: x(leaf, i, b) = SHA-256(seed || [leaf, i, b]).
import { fromText, sha256, toHex, type Bytes } from "./sha256.ts"

export type { Bytes }
export { toHex }

// --- the running example --------------------------------------------------------------------------------
export const SEED = "learn-hash-signatures"
export const MESSAGE = "PAY BOB 5"
export const BITS = 8 // the lesson's digest: the first 8 bits of SHA-256, so a key has 8 pairs. Real keys use all 256.
export const HEIGHT = 2 // the tree in the lesson has 2^2 = 4 one-time keys

export const H = (b: Bytes): Bytes => sha256(b)
export const short = (b: Bytes) => toHex(b).slice(0, 6)

/** The first n bits of SHA-256(message), first bit first. */
export function digestBits(message: string, n = BITS): number[] {
  const d = H(fromText(message))
  return Array.from({ length: n }, (_, i) => (d[i >> 3] >> (7 - (i & 7))) & 1)
}
export const bitString = (bits: number[]) => bits.join("")

// --- Lamport -----------------------------------------------------------------------------------------------
export type LamportKey = { sk: Bytes[][]; pk: Bytes[][] } // n pairs: [secret for a 0, secret for a 1], and their hashes

/** The one secret for position i and bit b of the key at `leaf`. */
export const secretOf = (seed: string, leaf: number, i: number, b: number): Bytes => H([...fromText(seed), leaf, i, b])

export function lamportKeygen(seed = SEED, leaf = 0, n = BITS): LamportKey {
  const sk = Array.from({ length: n }, (_, i) => [0, 1].map((b) => secretOf(seed, leaf, i, b)))
  return { sk, pk: sk.map((pair) => pair.map(H)) }
}

/** Reveal, for each bit of the digest, the secret that belongs to it. */
export const lamportSign = (sk: Bytes[][], bits: number[]): Bytes[] => bits.map((b, i) => sk[i][b])

/** Hash each revealed secret and compare it with the public hash for that bit. Anything of the wrong shape is refused. */
export function lamportVerify(pk: Bytes[][], bits: number[], sig: Bytes[]): boolean {
  if (sig.length !== bits.length || pk.length !== bits.length || bits.length === 0) return false
  return bits.every((b, i) => (b === 0 || b === 1) && sig[i].length === 32 && toHex(H(sig[i])) === toHex(pk[i][b]))
}

/** Sizes in bytes of a Lamport key for an n-bit digest and 32-byte hashes. */
export const lamportSizes = (n: number) => ({ secrets: 2 * n, secretKey: 2 * n * 32, publicKey: 2 * n * 32, signature: n * 32 })

// --- what a second signature gives away ----------------------------------------------------------------------
export type Signed = { message: string; bits: number[]; sig: Bytes[] }

/** For each position, the bits whose secret the attacker now holds: [has0, has1]. */
export function known(signed: Signed[], n = BITS): boolean[][] {
  const out = Array.from({ length: n }, () => [false, false])
  for (const s of signed) s.bits.forEach((b, i) => (out[i][b] = true))
  return out
}
export const knownCount = (k: boolean[][]) => k.flat().filter(Boolean).length
/** Can the attacker sign this digest with what they hold? */
export const canForge = (k: boolean[][], bits: number[]) => bits.every((b, i) => k[i][b])
/** How many of the 2^n digests can be signed with what is held: 2 for every position with both secrets, 1 for the rest. */
export const forgeableCount = (k: boolean[][]) => k.reduce((t, [a, b]) => t * (a && b ? 2 : 1), 1)
/** Sign a digest using only the secrets the attacker holds. */
export function forgeSig(signed: Signed[], bits: number[]): Bytes[] | null {
  const secrets = new Map<string, Bytes>()
  for (const s of signed) s.bits.forEach((b, i) => secrets.set(`${i}:${b}`, s.sig[i]))
  const sig = bits.map((b, i) => secrets.get(`${i}:${b}`))
  return sig.every((x) => x) ? (sig as Bytes[]) : null
}
/** Try "text #1", "text #2", ... until one has a digest the attacker can sign. The text is the attacker's wish plus a counter. */
export function grind(text: string, k: boolean[][], n = BITS, limit = 100000) {
  for (let c = 1; c <= limit; c++) {
    const message = `${text} #${c}`
    if (canForge(k, digestBits(message, n))) return { message, tries: c }
  }
  return null
}
/** log2 of the expected number of hashes an attacker needs to find a signable message after k signatures on random digests of n bits:
 *  each position is covered with probability 1 - 2^-k, so a digest is signable with probability (1 - 2^-k)^n. */
export const grindLog2 = (n: number, k: number) => -n * Math.log2(1 - 2 ** -k)

// --- Winternitz chains ----------------------------------------------------------------------------------------
/** H applied `steps` times. */
export const chain = (x: Bytes, steps: number): Bytes => (steps === 0 ? x : chain(H(x), steps - 1))
export const lgOf = (w: number) => Math.log2(w)

/** Chains for an n-bit digest and chain length w (RFC 8391 section 3.1.1): len1 for the digest, len2 for the checksum. */
export function wotsLen(n: number, w: number) {
  const len1 = Math.ceil(n / lgOf(w))
  const len2 = Math.floor(Math.log2(len1 * (w - 1)) / lgOf(w)) + 1
  return { len1, len2, len: len1 + len2 }
}
/** Sizes and work, for 32-byte hashes. Signing or key generation hashes every chain to its end; verifying finishes what is left. */
export function wotsCost(n: number, w: number) {
  const { len } = wotsLen(n, w)
  return { ...wotsLen(n, w), signatureBytes: len * 32, keygenHashes: len * (w - 1), averageVerifyHashes: (len * (w - 1)) / 2 }
}
/** The digest in base w, first digit first: n must be a multiple of lg w. */
export function toDigits(bits: number[], w: number): number[] {
  const g = lgOf(w)
  const out: number[] = []
  for (let i = 0; i < bits.length; i += g) out.push(bits.slice(i, i + g).reduce((t, b) => t * 2 + b, 0))
  return out
}
/** The checksum digits: the sum of (w - 1 - digit), written in base w with len2 digits. Without it, hashing a revealed value forward forges a larger digit. */
export function checksumDigits(digits: number[], w: number, len2: number): number[] {
  let c = digits.reduce((t, d) => t + (w - 1 - d), 0)
  const out: number[] = []
  for (let i = 0; i < len2; i++) { out.unshift(c % w); c = Math.floor(c / w) }
  return out
}
export const wotsDigits = (bits: number[], w: number) => {
  const d = toDigits(bits, w)
  return [...d, ...checksumDigits(d, w, wotsLen(bits.length, w).len2)]
}
export type WotsKey = { sk: Bytes[]; pk: Bytes[] }
export function wotsKeygen(seed = SEED, leaf = 0, n = BITS, w = 16): WotsKey {
  const { len } = wotsLen(n, w)
  const sk = Array.from({ length: len }, (_, i) => H([...fromText(seed), leaf, i, 2]))
  return { sk, pk: sk.map((x) => chain(x, w - 1)) }
}
export const wotsSign = (key: WotsKey, digits: number[]): Bytes[] => digits.map((d, i) => chain(key.sk[i], d))
export function wotsVerify(pk: Bytes[], digits: number[], sig: Bytes[], w: number): boolean {
  if (sig.length !== pk.length || digits.length !== pk.length) return false
  return digits.every((d, i) => d >= 0 && d < w && toHex(chain(sig[i], w - 1 - d)) === toHex(pk[i]))
}

// --- a tree of one-time keys ---------------------------------------------------------------------------------
// Same rule as the Merkle lesson (RFC 9162): a leaf is H(0x00 || data), a pair is H(0x01 || left || right).
export const leafOf = (pk: Bytes[][]): Bytes => H([0, ...pk.flat(2)])
export const pairOf = (l: Bytes, r: Bytes): Bytes => H([1, ...l, ...r])

export type Tree = { keys: LamportKey[]; levels: Bytes[][] } // levels[0] are the leaves, the last is [root]
export function buildTree(seed = SEED, height = HEIGHT, n = BITS): Tree {
  const keys = Array.from({ length: 2 ** height }, (_, leaf) => lamportKeygen(seed, leaf, n))
  const levels = [keys.map((k) => leafOf(k.pk))]
  while (levels.at(-1)!.length > 1) {
    const cur = levels.at(-1)!
    levels.push(Array.from({ length: cur.length / 2 }, (_, i) => pairOf(cur[2 * i], cur[2 * i + 1])))
  }
  return { keys, levels }
}
export const rootOf = (t: Tree) => t.levels.at(-1)![0]

export type TreeSig = { index: number; sig: Bytes[]; pk: Bytes[][]; path: Bytes[] }
/** The signature for leaf `index`: the one-time signature, the one-time public key, and the sibling hash at each level. */
export function treeSign(t: Tree, index: number, message: string): TreeSig {
  const k = t.keys[index]
  const path = t.levels.slice(0, -1).map((lvl, h) => lvl[(index >> h) ^ 1])
  return { index, sig: lamportSign(k.sk, digestBits(message, k.sk.length)), pk: k.pk, path }
}
/** The verifier knows only the root and the height. The index decides left or right at every level, never the sender's say-so. */
export function treeVerify(root: Bytes, height: number, message: string, s: TreeSig): boolean {
  if (!Number.isInteger(s.index) || s.index < 0 || s.index >= 2 ** height || s.path.length !== height) return false
  if (s.pk.length === 0 || s.pk.some((p) => p.length !== 2) || s.path.some((p) => p.length !== 32)) return false
  if (!lamportVerify(s.pk, digestBits(message, s.pk.length), s.sig)) return false
  let cur = leafOf(s.pk)
  s.path.forEach((sib, h) => { cur = ((s.index >> h) & 1) === 0 ? pairOf(cur, sib) : pairOf(sib, cur) })
  return toHex(cur) === toHex(root)
}
/** The values the verifier computes, bottom first: the leaf, then each parent up to the root. */
export function treeTrace(s: TreeSig): Bytes[] {
  const out = [leafOf(s.pk)]
  s.path.forEach((sib, h) => out.push(((s.index >> h) & 1) === 0 ? pairOf(out.at(-1)!, sib) : pairOf(sib, out.at(-1)!)))
  return out
}
/** Sizes of this kind of signature with an n-bit digest and 2^height keys: the one-time signature, the whole one-time public key, the path. */
export const treeSigBytes = (n: number, height: number) => n * 32 + 2 * n * 32 + height * 32

// --- the signer's counter --------------------------------------------------------------------------------------
export type Signer = { tree: Tree; next: number; issued: { index: number; message: string; sig: TreeSig }[] }
export const newSigner = (tree = buildTree()): Signer => ({ tree, next: 0, issued: [] })
/** Sign with the next unused key, then move the counter. Returns null when every key is used. */
export function signNext(s: Signer, message: string): Signer {
  if (s.next >= s.tree.keys.length) return s
  return { ...s, next: s.next + 1, issued: [...s.issued, { index: s.next, message, sig: treeSign(s.tree, s.next, message) }] }
}
/** What the attacker holds for one leaf: every signature issued with that index. */
export const heldAt = (s: Signer, index: number): Signed[] =>
  s.issued.filter((x) => x.index === index).map((x) => ({ message: x.message, bits: digestBits(x.message, x.sig.sig.length), sig: x.sig.sig }))

// --- SLH-DSA (FIPS 205 Table 2) --------------------------------------------------------------------------------
export type SlhSet = { name: string; n: number; h: number; d: number; hPrime: number; a: number; k: number; lgw: number; m: number; category: number; pk: number; sig: number }
const slh = (name: string, n: number, h: number, d: number, a: number, k: number, category: number): SlhSet => {
  const lgw = 4
  const len = 2 * n + 3 // WOTS+ chains: 8n / lg w for the digest and 3 for the checksum
  const m = Math.ceil((k * a) / 8) + Math.ceil((h - h / d) / 8) + Math.ceil(h / d / 8) // bytes of message hash: FORS indices, tree index, leaf index
  return { name, n, h, d, hPrime: h / d, a, k, lgw, m, category, pk: 2 * n, sig: (1 + k * (1 + a) + h + d * len) * n }
}
/** The six shapes of FIPS 205 Table 2. Each comes in a SHA-2 and a SHAKE version with the same sizes. */
export const SLH_SETS: SlhSet[] = [
  slh("SLH-DSA-128s", 16, 63, 7, 12, 14, 1),
  slh("SLH-DSA-128f", 16, 66, 22, 6, 33, 1),
  slh("SLH-DSA-192s", 24, 63, 7, 14, 17, 3),
  slh("SLH-DSA-192f", 24, 66, 22, 8, 33, 3),
  slh("SLH-DSA-256s", 32, 64, 8, 14, 22, 5),
  slh("SLH-DSA-256f", 32, 68, 17, 9, 35, 5),
]
/** The pieces of one signature, in bytes: the random value, the FORS part, and d WOTS+ signatures with their tree paths. */
export const slhParts = (p: SlhSet) => ({ random: p.n, fors: p.k * (1 + p.a) * p.n, hypertree: (p.h + p.d * (2 * p.n + 3)) * p.n })

/** log2 of the chance that a random message's k leaves are all already revealed, after a FORS key (k trees, 2^a leaves each) has signed u messages. */
export const forsForgeLog2 = (a: number, k: number, u: number) => k * Math.log2(1 - (1 - 2 ** -a) ** u)

/** Familiar signatures for comparison, in bytes (RFC 8032 for Ed25519; RSA-2048 signs with a 2048-bit number). */
export const CLASSIC = [
  { name: "Ed25519", pk: 32, sig: 64 },
  { name: "RSA-2048", pk: 256, sig: 256 },
]
