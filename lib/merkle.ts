// Merkle trees as in RFC 6962 and RFC 9162, written to be read. Every number in the Merkle lesson comes from here.
// Hashes travel as lowercase hex text (64 characters = 32 bytes). SHA-256 comes from lib/sha256.ts.
import { fromHex, fromText, sha256, toHex, type Bytes } from "./sha256.ts"

export type { Bytes }
export { fromHex, fromText, toHex }
export type Hex = string

const hash = (b: Bytes): Hex => toHex(sha256(b))

// --- the running example -------------------------------------------------------------------------------
// Eight small files. The text of c.txt is "charlie", and so on down the phonetic alphabet.
export const FILES = [
  { name: "a.txt", text: "alpha" },
  { name: "b.txt", text: "bravo" },
  { name: "c.txt", text: "charlie" },
  { name: "d.txt", text: "delta" },
  { name: "e.txt", text: "echo" },
  { name: "f.txt", text: "foxtrot" },
  { name: "g.txt", text: "golf" },
  { name: "h.txt", text: "hotel" },
]
/** Three files appended later, for the append-only log in level 4. */
export const MORE_FILES = [
  { name: "i.txt", text: "india" },
  { name: "j.txt", text: "juliet" },
  { name: "k.txt", text: "kilo" },
]

/** The first 6 of 64 hex characters, which is how the lesson shows a hash on a small screen. */
export const short = (h: Hex) => h.slice(0, 6)

// --- hashing one leaf, hashing one pair ---------------------------------------------------------------
// RFC 9162 section 2.1.1: a leaf is HASH(0x00 || data), a pair is HASH(0x01 || left || right).
// `prefix = false` gives the plain version (HASH(data) and HASH(left || right)) that level 2 takes apart.
export const leafHash = (data: Bytes, prefix = true): Hex => hash(prefix ? [0x00, ...data] : data)
export const nodeHash = (left: Hex, right: Hex, prefix = true): Hex => hash([...(prefix ? [0x01] : []), ...fromHex(left), ...fromHex(right)])
export const EMPTY_ROOT: Hex = hash([]) // the root of a tree with no leaves: the hash of the empty string

/** Leaf hashes of a list of texts. */
export const leafHashes = (texts: string[], prefix = true): Hex[] => texts.map((t) => leafHash(fromText(t), prefix))

/** The largest power of two smaller than n, for n >= 2. RFC 9162 splits a tree of n leaves into k on the left and n - k on the right. */
export function split(n: number): number {
  let k = 1
  while (k * 2 < n) k *= 2
  return k
}

/** The Merkle Tree Hash of a list of leaf hashes (RFC 9162 section 2.1.1). */
export function rootOf(hashes: Hex[], prefix = true): Hex {
  if (hashes.length === 0) return EMPTY_ROOT
  if (hashes.length === 1) return hashes[0]
  const k = split(hashes.length)
  return nodeHash(rootOf(hashes.slice(0, k), prefix), rootOf(hashes.slice(k), prefix), prefix)
}

/** Every level from the leaves up, pairing neighbours and carrying a lone last hash up unchanged. For any n this is the same tree as `rootOf`. */
export function levels(hashes: Hex[], prefix = true): Hex[][] {
  const out = [hashes]
  let cur = hashes
  while (cur.length > 1) {
    const next: Hex[] = []
    for (let i = 0; i < cur.length; i += 2) next.push(i + 1 < cur.length ? nodeHash(cur[i], cur[i + 1], prefix) : cur[i])
    out.push(next)
    cur = next
  }
  return out
}

// --- the running example, computed ---------------------------------------------------------------------
export const LEAVES: Hex[] = leafHashes(FILES.map((f) => f.text))
export const LEVELS: Hex[][] = levels(LEAVES) // 8, 4, 2, 1 hashes
export const ROOT: Hex = LEVELS[3][0]

// --- inclusion proofs -----------------------------------------------------------------------------------
export type Side = "left" | "right"
export type Step = { hash: Hex; side: Side } // the sibling, and which side of the running value it sits on

/** The proof for leaf m: the sibling at each level, bottom first (RFC 9162 section 2.1.3.1), with its side. */
export function proof(m: number, hashes: Hex[], prefix = true): Step[] {
  if (hashes.length === 1) return []
  const k = split(hashes.length)
  return m < k
    ? [...proof(m, hashes.slice(0, k), prefix), { hash: rootOf(hashes.slice(k), prefix), side: "right" }]
    : [...proof(m - k, hashes.slice(k), prefix), { hash: rootOf(hashes.slice(0, k), prefix), side: "left" }]
}

/** How many hashes leaf m of n needs, without hashing anything. */
export function proofLength(m: number, n: number): number {
  if (n === 1) return 0
  const k = split(n)
  return m < k ? 1 + proofLength(m, k) : 1 + proofLength(m - k, n - k)
}

/** The longest proof in a tree of n leaves: the number of times n can be halved, rounding up. */
export function maxProofLength(n: number): number {
  let h = 0
  while (2 ** h < n) h++
  return h
}

export const HASH_BYTES = 32
export const COST_SIZES = [8, 1000, 1_000_000, 1_000_000_000]
export const PIECE_BYTES = 1000 // the lesson's pieces: 1,000 bytes each

/** Hashes and bytes a proof needs, and what a plain list of hashes would cost. */
export function cost(n: number) {
  const hashes = maxProofLength(n)
  return { leaves: n, hashes, proofBytes: hashes * HASH_BYTES, listBytes: n * HASH_BYTES, fileBytes: n * PIECE_BYTES }
}

/** The simple check: fold the proof into the file's hash and compare with the root. It trusts the sides the sender wrote. */
export function verifySides(leaf: Hex, steps: Step[], root: Hex, prefix = true): boolean {
  let h = leaf
  for (const s of steps) h = s.side === "left" ? nodeHash(s.hash, h, prefix) : nodeHash(h, s.hash, prefix)
  return h === root
}

/** The values the verifier computes, one per step, for the figures. The first is the leaf hash. */
export function verifyTrace(leaf: Hex, steps: Step[], prefix = true): Hex[] {
  const out = [leaf]
  for (const s of steps) out.push(s.side === "left" ? nodeHash(s.hash, out[out.length - 1], prefix) : nodeHash(out[out.length - 1], s.hash, prefix))
  return out
}

/** RFC 9162 section 2.1.3.2: the left or right is worked out from the index and the tree size, and the proof must have exactly the right length. */
export function verifyInclusion(index: number, size: number, leaf: Hex, path: Hex[], root: Hex, prefix = true): boolean {
  if (index < 0 || index >= size) return false
  let fn = index
  let sn = size - 1
  let r = leaf
  for (const p of path) {
    if (sn === 0) return false
    if (fn & 1 || fn === sn) {
      r = nodeHash(p, r, prefix)
      if (!(fn & 1)) while (!(fn & 1) && fn !== 0) { fn >>= 1; sn >>= 1 }
    } else r = nodeHash(r, p, prefix)
    fn >>= 1
    sn >>= 1
  }
  return sn === 0 && r === root
}

// --- consistency proofs ---------------------------------------------------------------------------------
/** RFC 9162 section 2.1.4.1: the hashes that show the tree of the first m leaves is the start of the tree of all of them. */
export function consistencyProof(m: number, hashes: Hex[]): Hex[] {
  const sub = (m: number, hs: Hex[], known: boolean): Hex[] => {
    const n = hs.length
    if (m === n) return known ? [] : [rootOf(hs)]
    const k = split(n)
    return m <= k ? [...sub(m, hs.slice(0, k), known), rootOf(hs.slice(k))] : [...sub(m - k, hs.slice(k), false), rootOf(hs.slice(0, k))]
  }
  return sub(m, hashes, true)
}

/** RFC 9162 section 2.1.4.2: from the old root, the new root and the proof, rebuild both and compare. */
export function verifyConsistency(first: number, second: number, firstHash: Hex, secondHash: Hex, proofPath: Hex[]): boolean {
  if (!(first > 0 && first < second) || proofPath.length === 0) return false
  const path = (first & (first - 1)) === 0 ? [firstHash, ...proofPath] : proofPath
  let fn = first - 1
  let sn = second - 1
  while (fn & 1) { fn >>= 1; sn >>= 1 }
  let fr = path[0]
  let sr = path[0]
  for (const c of path.slice(1)) {
    if (sn === 0) return false
    if (fn & 1 || fn === sn) {
      fr = nodeHash(c, fr)
      sr = nodeHash(c, sr)
      if (!(fn & 1)) while (!(fn & 1) && fn !== 0) { fn >>= 1; sn >>= 1 }
    } else sr = nodeHash(sr, c)
    fn >>= 1
    sn >>= 1
  }
  return fr === firstHash && sr === secondHash && sn === 0
}

// --- Bitcoin's way with an odd number of hashes ----------------------------------------------------------
// Bitcoin pairs hashes with SHA-256 applied twice, and when a level has an odd number of hashes it pairs the last one with itself.
const sha256d = (b: Bytes): Hex => hash(sha256(b))
export const bitcoinPair = (l: Hex, r: Hex): Hex => sha256d([...fromHex(l), ...fromHex(r)])
export function bitcoinRoot(ids: Hex[]): Hex {
  let cur = ids
  while (cur.length > 1) {
    const level = cur.length % 2 ? [...cur, cur[cur.length - 1]] : cur
    cur = Array.from({ length: level.length / 2 }, (_, i) => bitcoinPair(level[2 * i], level[2 * i + 1]))
  }
  return cur[0]
}
/** Bitcoin Core's defence: refuse a list in which two hashes that get paired are equal (src/consensus/merkle.cpp). */
export function bitcoinMutated(ids: Hex[]): boolean {
  let cur = ids
  while (cur.length > 1) {
    for (let i = 0; i + 1 < cur.length; i += 2) if (cur[i] === cur[i + 1]) return true
    const level = cur.length % 2 ? [...cur, cur[cur.length - 1]] : cur
    cur = Array.from({ length: level.length / 2 }, (_, i) => bitcoinPair(level[2 * i], level[2 * i + 1]))
  }
  return false
}

// --- a tree as a drawing -----------------------------------------------------------------------------------
/** One node of a tree for the figures. `height` is 0 for a leaf. `copy` marks a hash that Bitcoin's rule pairs with itself. */
export type TNode = { key: string; hash: Hex; height: number; lo: number; hi: number; kids?: [TNode, TNode]; copy?: boolean }

/** The tree over these leaf hashes: "split" is RFC 9162 (a lone leaf goes up alone), "duplicate" is Bitcoin's (the last hash is paired with itself). */
export function treeOf(leaves: Hex[], rule: "split" | "duplicate" = "split"): TNode {
  if (rule === "split") {
    const build = (lo: number, hi: number): TNode => {
      if (hi - lo === 1) return { key: `${lo}`, hash: leaves[lo], height: 0, lo, hi }
      const k = split(hi - lo)
      const kids: [TNode, TNode] = [build(lo, lo + k), build(lo + k, hi)]
      return { key: `${lo}-${hi}`, hash: nodeHash(kids[0].hash, kids[1].hash), height: 1 + Math.max(kids[0].height, kids[1].height), lo, hi, kids }
    }
    return build(0, leaves.length)
  }
  let cur: TNode[] = leaves.map((h, i) => ({ key: `${i}`, hash: h, height: 0, lo: i, hi: i + 1 }))
  while (cur.length > 1) {
    const next: TNode[] = []
    for (let i = 0; i < cur.length; i += 2) {
      const l = cur[i]
      const r = cur[i + 1] ?? { ...l, key: `${l.key}'`, copy: true }
      next.push({ key: `${l.key}+${r.key}`, hash: bitcoinPair(l.hash, r.hash), height: 1 + Math.max(l.height, r.height), lo: l.lo, hi: r.hi, kids: [l, r] })
    }
    cur = next
  }
  return cur[0]
}

// --- the break-it lab: a verifier with checks missing, and four attacks ---------------------------------
export type AttackId = "fakeFile" | "nodeAsLeaf" | "ownRoot" | "wrongIndex"
export const ATTACKS: { id: AttackId; name: string; says: string }[] = [
  { id: "fakeFile", name: "A file made of two hashes", says: "Here is a 64-byte file. It is leaf 0 of a tree with 2 leaves." },
  { id: "nodeAsLeaf", name: "An inner hash passed off as a leaf", says: "Here is the hash of an entry. It is leaf 0 of a tree with 2 leaves." },
  { id: "ownRoot", name: "A changed file with its own root", says: "Here is evil.txt, its proof, and the root it belongs to." },
  { id: "wrongIndex", name: "The real file at the wrong place", says: "Here is c.txt, with a genuine proof. It is leaf 3." },
]
export type Config = { prefix: boolean; exact: boolean; trusted: boolean }
type Claim = { file?: Bytes; leaf?: Hex; index: number; steps: Step[]; root: Hex }

/** The tree the verifier trusts: the eight files, with or without the tag bytes. */
export function world(prefix: boolean) {
  const leaves = leafHashes(FILES.map((f) => f.text), prefix)
  const lv = levels(leaves, prefix)
  return { leaves, levels: lv, root: lv[3][0] }
}

function claimFor(id: AttackId, prefix: boolean): Claim {
  const w = world(prefix)
  if (id === "fakeFile") {
    const [n01, n23] = [w.levels[1][0], w.levels[1][1]] // the two children of the node above them
    return { file: [...fromHex(n01), ...fromHex(n23)], index: 0, steps: [{ hash: w.levels[2][1], side: "right" }], root: w.root }
  }
  if (id === "nodeAsLeaf") return { leaf: w.levels[2][0], index: 0, steps: [{ hash: w.levels[2][1], side: "right" }], root: w.root }
  if (id === "ownRoot") {
    const texts = FILES.map((f) => f.text)
    texts[2] = "evil"
    const lv = levels(leafHashes(texts, prefix), prefix)
    return { file: fromText("evil"), index: 2, steps: proof(2, lv[0], prefix), root: lv[3][0] }
  }
  return { file: fromText(FILES[2].text), index: 3, steps: proof(2, w.leaves, prefix), root: w.root }
}

/** Run one attack against a verifier that has the checks in `cfg` switched on. `why` says in words what decided it. */
export function labRun(cfg: Config, id: AttackId): { accepted: boolean; why: string } {
  const c = claimFor(id, cfg.prefix)
  const w = world(cfg.prefix)
  const root = cfg.trusted ? w.root : c.root
  const leaf = c.file ? leafHash(c.file, cfg.prefix) : c.leaf!
  const ok = cfg.exact ? verifyInclusion(c.index, FILES.length, leaf, c.steps.map((s) => s.hash), root, cfg.prefix) : verifySides(leaf, c.steps, root, cfg.prefix)
  if (!ok) {
    const why =
      id === "fakeFile" ? (cfg.prefix ? "The file was hashed with the 00 tag, so its hash is not the inner hash, and the proof does not reach the root." : "The proof has 1 hash, and a tree of 8 leaves needs 3.")
      : id === "nodeAsLeaf" ? "The proof has 1 hash, and a tree of 8 leaves needs 3."
      : id === "ownRoot" ? "The proof does not reach the root the verifier already trusts."
      : "Position 3 gives a different left and right at each step, so the proof does not reach the root."
    return { accepted: false, why }
  }
  const why =
    id === "fakeFile" ? "The 64 bytes hash to the inner hash, so a shorter tree with the same root was accepted."
    : id === "nodeAsLeaf" ? "An inner hash looks like any other hash, so a shorter tree with the same root was accepted."
    : id === "ownRoot" ? "The proof reaches the root that came with it. Anyone can build such a pair."
    : "The sides come from the sender, so the proof never tests the claim that the file is leaf 3."
  return { accepted: true, why }
}
