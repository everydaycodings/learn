// A Merkle tree of Lamport keys: one public key, four signatures. The shape of XMSS and LMS, at lesson size.
// Real systems use a vetted SLH-DSA (FIPS 205) or LMS/XMSS (RFC 8554, RFC 8391, SP 800-208) library, never this.
import { createHash } from "node:crypto"

const sha = (b: number[]) => Array.from(createHash("sha256").update(Buffer.from(b)).digest())
const hex = (b: number[]) => Buffer.from(b).toString("hex")
const text = (s: string) => Array.from(Buffer.from(s))
const SEED = text("learn-hash-signatures")
const N = 8 // @note Digest bits per one-time key, as in the Lamport listing.
const HEIGHT = 2 // @note The tree has 2 levels above the leaves, so 2 x 2 = 4 one-time keys.

// @step keygen
const secret = (leaf: number, i: number, b: number) => sha([...SEED, leaf, i, b]) // @note The same derivation as before, with the leaf number added so every leaf has its own secrets.
const sk = Array.from({ length: 2 ** HEIGHT }, (_, leaf) => Array.from({ length: N }, (_, i) => [0, 1].map((b) => secret(leaf, i, b))))
const pk = sk.map((key) => key.map((pair) => pair.map(sha))) // @note One Lamport public key per leaf.
const leafOf = (p: number[][][]) => sha([0, ...p.flat(2)]) // @note A leaf is the hash of a whole one-time public key, with a 0 in front.
const pairOf = (l: number[], r: number[]) => sha([1, ...l, ...r]) // @note A parent is the hash of its two children, with a 1 in front, as in the Merkle tree lesson.
const levels: number[][][] = [pk.map(leafOf)]
while (levels.at(-1)!.length > 1) {
  const cur = levels.at(-1)!
  levels.push(cur.filter((_, i) => i % 2 === 0).map((l, i) => pairOf(l, cur[2 * i + 1]))) // @note Hash neighbours in pairs until one hash is left.
}
const root = levels.at(-1)![0] // @note The root is the whole public key: 32 bytes, however many one-time keys sit under it.
// @end

function digestBits(message: string): number[] {
  const d = sha(text(message))
  return Array.from({ length: N }, (_, i) => (d[i >> 3] >> (7 - (i & 7))) & 1)
}

type Sig = { index: number; sig: number[][]; pk: number[][][]; path: number[][] }

// @step sign
let counter = 0 // @note The signer's state: the next unused leaf. It must never go backwards.
function sign(message: string): Sig | null {
  if (counter >= 2 ** HEIGHT) return null // @note Every one-time key is used. A stateful scheme stops here.
  const index = counter++ // @note Move the counter before the signature leaves the signer.
  return signAt(index, message)
}
function signAt(index: number, message: string): Sig {
  const sig = digestBits(message).map((b, i) => sk[index][i][b]) // @note The one-time signature, as in the Lamport listing.
  const path = levels.slice(0, -1).map((lvl, h) => lvl[(index >> h) ^ 1]) // @note The sibling hash at each level: what the verifier needs to climb to the root.
  return { index, sig, pk: pk[index], path }
}
// @end

// @step verify
function verify(message: string, s: Sig): boolean {
  if (!Number.isInteger(s.index) || s.index < 0 || s.index >= 2 ** HEIGHT) return false // @note The index must be one of the real leaves. -1 and 4 are refused.
  if (s.path.length !== HEIGHT || s.sig.length !== N || s.pk.length !== N) return false // @note A path or signature of the wrong length is refused.
  const bits = digestBits(message)
  const ok = bits.every((b, i) => s.sig[i].length === 32 && hex(sha(s.sig[i])) === hex(s.pk[i][b])) // @note First the Lamport check against the public key that came with the signature.
  if (!ok) return false
  let cur = leafOf(s.pk) // @note Then climb: is that public key one of the leaves under the root?
  s.path.forEach((sib, h) => { cur = ((s.index >> h) & 1) === 0 ? pairOf(cur, sib) : pairOf(sib, cur) }) // @note The index, not the sender, says whether the sibling is on the left or the right.
  return hex(cur) === hex(root)
}
// @end

const word = (ok: boolean) => (ok ? "accepted" : "rejected")
console.log("root       :", hex(root))
console.log("signature  :", N * 32 + 2 * N * 32 + HEIGHT * 32, "bytes = 8 secrets + 16 hashes + 2 path hashes, 32 bytes each")
const messages = ["PAY BOB 5", "PAY BOB 6", "PAY BOB 7", "PAY BOB 8"]
const signed = messages.map((m) => sign(m)!)
signed.forEach((s, i) => console.log(`sign ${i}     : index ${s.index} ${messages[i]} ${word(verify(messages[i], s))}`))
console.log("fifth      :", sign("PAY BOB 9") === null ? "refused, all 4 keys used" : "signed")
const s1 = signed[1]
console.log("wrong text :", word(verify("PAY BOB 5", s1)))
console.log("index -1   :", word(verify(messages[1], { ...s1, index: -1 })))
console.log("index 4    :", word(verify(messages[1], { ...s1, index: 4 })))
console.log("index moved:", word(verify(messages[1], { ...s1, index: 0 })))
console.log("empty path :", word(verify(messages[1], { ...s1, path: [] })))
console.log("short path :", word(verify(messages[1], { ...s1, path: s1.path.slice(1) })))
console.log("bad path   :", word(verify(messages[1], { ...s1, path: [s1.path[0].map((x, i) => (i ? x : x ^ 1)), s1.path[1]] })))

// @step reuse
counter = 0 // @note A backup of the counter is restored. The signer forgets that leaf 0 was used.
const again = sign("PAY EVE 500")! // @note Leaf 0 signs a second, different message.
console.log("restored   : index", again.index, "signs a second message,", word(verify("PAY EVE 500", again)))
const has = Array.from({ length: N }, () => [false, false])
const secrets = new Map<string, number[]>()
for (const [m, s] of [["PAY BOB 5", signed[0]], ["PAY EVE 500", again]] as const)
  digestBits(m).forEach((v, i) => { has[i][v] = true; secrets.set(`${i}${v}`, s.sig[i]) }) // @note Anyone who saw both signatures holds these secrets.
for (let c = 1; ; c++) {
  const m = `PAY MALLORY 500 #${c}` // @note The attacker looks for a message whose digest needs only secrets they hold.
  const bits = digestBits(m)
  if (!bits.every((v, i) => has[i][v])) continue
  const forged = { ...again, sig: bits.map((v, i) => secrets.get(`${i}${v}`)!) } // @note Same leaf, same path, same public key. Only the revealed secrets change.
  console.log("forged     :", m, word(verify(m, forged)), "(never signed by the owner)")
  break
}
// @end
