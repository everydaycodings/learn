// A Lamport one-time signature with SHA-256, from scratch. This key signs 8 bits so it fits on a page; a real one signs all 256.
import { createHash } from "node:crypto"

const sha = (b: number[]) => Array.from(createHash("sha256").update(Buffer.from(b)).digest()) // @note SHA-256 of a list of bytes, as a list of 32 bytes.
const hex = (b: number[]) => Buffer.from(b).toString("hex")
const text = (s: string) => Array.from(Buffer.from(s))
const SEED = text("learn-hash-signatures") // @note Every secret comes from this seed, so every language prints the same key. Real keys use fresh random bytes.
const N = 8 // @note The number of digest bits this key can sign.

// @step keygen
const secret = (i: number, b: number) => sha([...SEED, 0, i, b]) // @note The secret for position i and bit value b: a hash of the seed and where it belongs.
const sk = Array.from({ length: N }, (_, i) => [0, 1].map((b) => secret(i, b))) // @note 8 pairs of secrets: 16 in all.
const pk = sk.map((pair) => pair.map(sha)) // @note The public key is the hash of every secret. Nobody can run a hash backwards to find a secret.
// @end

function digestBits(message: string): number[] {
  const d = sha(text(message))
  return Array.from({ length: N }, (_, i) => (d[i >> 3] >> (7 - (i & 7))) & 1) // @note The first 8 bits of the message's SHA-256, first bit first.
}

// @step sign
const sign = (bits: number[]) => bits.map((b, i) => sk[i][b]) // @note For each bit, reveal the secret that belongs to its value. The other secret of the pair stays hidden.
// @end

// @step verify
function verify(bits: number[], sig: number[][]): boolean {
  if (bits.length !== N || sig.length !== N) return false // @note A signature of the wrong length is refused before anything else.
  return bits.every((b, i) => sig[i].length === 32 && hex(sha(sig[i])) === hex(pk[i][b])) // @note Hash each revealed secret and compare it with the public hash for that bit.
}
// @end

const message = "PAY BOB 5"
const bits = digestBits(message)
const sig = sign(bits)
console.log("message    :", message)
console.log("digest     :", bits.join(""))
console.log("key        : pair 0 hashes", hex(pk[0][0]).slice(0, 6), hex(pk[0][1]).slice(0, 6))
console.log(`signature  : ${sig.length} secrets of 32 bytes = ${sig.length * 32} bytes`)
console.log("verify     :", verify(bits, sig) ? "accepted" : "rejected")
console.log("other text :", verify(digestBits("PAY BOB 6"), sig) ? "accepted" : "rejected", "(PAY BOB 6)")
console.log("empty sig  :", verify(bits, []) ? "accepted" : "rejected")
console.log("full size  : 256 pairs, signature", 256 * 32, "bytes, public key", 2 * 256 * 32, "bytes")

// @step leak
const second = "PAY EVE 500"
const bits2 = digestBits(second)
const sig2 = sign(bits2) // @note A careless signer uses the same key for a second message.
const has = Array.from({ length: N }, () => [false, false])
for (const b of [bits, bits2]) b.forEach((v, i) => { has[i][v] = true }) // @note Everything revealed is now known to anyone who saw the signatures.
const held = has.flat().filter(Boolean).length
const signable = has.reduce((t, [a, b]) => t * (a && b ? 2 : 1), 1) // @note A position with both secrets known can sign either bit, so it doubles the digests the attacker can sign.
console.log("second     :", second, "digest", bits2.join(""))
console.log(`known      : ${held} of ${2 * N} secrets`)
console.log(`signable   : ${signable} of ${2 ** N} digests`)

function grind(wish: string, known: boolean[][]) {
  for (let c = 1; ; c++) { // @note Try "wish #1", "wish #2", ... until a message's digest uses only secrets the attacker holds.
    const m = `${wish} #${c}`
    if (digestBits(m).every((v, i) => known[i][v])) return m
  }
}
const forgedText = grind("PAY MALLORY 500", has)
const secrets = new Map<string, number[]>()
for (const [b, s] of [[bits, sig], [bits2, sig2]] as const) b.forEach((v, i) => secrets.set(`${i}${v}`, s[i]))
const forged = digestBits(forgedText).map((v, i) => secrets.get(`${i}${v}`)!) // @note The forged signature is built only from secrets that were already revealed.
console.log("forged     :", forgedText, verify(digestBits(forgedText), forged) ? "accepted" : "rejected")
const one = Array.from({ length: N }, (_, i) => [bits[i] === 0, bits[i] === 1])
console.log("one signature only :", grind("PAY MALLORY 500", one))
// @end
