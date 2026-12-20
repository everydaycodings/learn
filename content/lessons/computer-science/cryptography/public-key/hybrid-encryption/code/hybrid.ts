// Hybrid encryption with a toy capsule: Alice locks a file for Bob, who has published one public number.
// The capsule uses the clock of 23 (as in the Diffie-Hellman lesson). The key derivation (HKDF-SHA-256) and the lock (AES-128-GCM) are real.
import { createCipheriv, createDecipheriv, hkdfSync } from "node:crypto"

const P = 23n, G = 5n
const LABEL = Buffer.from("toy-hybrid v1")
const HEADER = Buffer.from("keats.txt")
const BOB_SK = 15n, BOB_PK = 19n // Bob keeps 15 and publishes 5^15 mod 23 = 19
const FILE = Buffer.from("Beauty is truth, truth beauty")

const pow = (b: bigint, e: bigint) => { let r = 1n; for (let i = 0n; i < e; i++) r = (r * b) % P; return r }

// @step capsule
function encap(pkR: bigint, e: bigint): [bigint, bigint] {
  return [pow(G, e), pow(pkR, e)] // @note Alice's throwaway number e gives the public enc (5^e) and, with Bob's public number, the shared number. Both come from one e.
}

function decap(enc: bigint, sk: bigint): bigint | null {
  if (enc < 2n || enc > P - 2n) return null // @note Refuse 0, 1 and 22 (and anything off the clock): they force the shared number to one of two values.
  return pow(enc, sk) // @note Bob raises enc to his private number and gets Alice's number without ever seeing e.
}
// @end

// @step derive
function deriveKey(shared: bigint, enc: bigint, pkR: bigint): Buffer {
  const info = Buffer.concat([LABEL, Buffer.from([Number(enc), Number(pkR)])]) // @note The label says what the key is for. enc and Bob's public number tie the key to this capsule and this recipient.
  return Buffer.from(hkdfSync("sha256", Buffer.from([Number(shared)]), Buffer.alloc(0), info, 16)) // @note 16 bytes for AES-128. Never use the shared number itself as a key.
}
// @end

// @step nonce
function counterNonce(index: number, last: boolean): Buffer {
  const n = Buffer.alloc(12)
  n.writeUInt32BE(index, 7) // @note Seven zero bytes, then the chunk number in four bytes...
  n[11] = last ? 1 : 0 // @note ...then 1 for the last chunk. A counter is safe here only because the key is new for every package.
  return n
}
// @end

const seal = (key: Buffer, nonce: Buffer, pt: Buffer) => {
  const c = createCipheriv("aes-128-gcm", key, nonce)
  c.setAAD(HEADER)
  return Buffer.concat([c.update(pt), c.final(), c.getAuthTag()])
}
const open = (key: Buffer, nonce: Buffer, blob: Buffer) => {
  const d = createDecipheriv("aes-128-gcm", key, nonce)
  d.setAAD(HEADER)
  d.setAuthTag(blob.subarray(blob.length - 16))
  return Buffer.concat([d.update(blob.subarray(0, blob.length - 16)), d.final()]) // final() throws when the tag does not match
}

// @step seal
function sealFile(pkR: bigint, e: bigint, chunks: Buffer[]) {
  const [enc, shared] = encap(pkR, e)
  const key = deriveKey(shared, enc, pkR)
  const sealed = chunks.map((c, i) => seal(key, counterNonce(i, i === chunks.length - 1), c)) // @note The file name is the associated data: checked, not hidden. The last chunk is sealed as the last.
  return { enc, sealed, key }
}
// @end

// @step open
function openFile(sk: bigint, pk: bigint, enc: bigint, sealed: Buffer[]): Buffer | null {
  const shared = decap(enc, sk)
  if (shared === null || sealed.length === 0) return null // @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
  const key = deriveKey(shared, enc, pk)
  try {
    const out = sealed.map((blob, i) => open(key, counterNonce(i, i === sealed.length - 1), blob)) // @note Bob treats the chunk he received last as the last one, so a cut-off file fails here.
    return Buffer.concat(out) // @note Plaintext is released only after every chunk has been checked.
  } catch {
    return null // @note One bad chunk and nothing is handed back.
  }
}
// @end

const chunks: Buffer[] = []
for (let i = 0; i < FILE.length; i += 10) chunks.push(FILE.subarray(i, i + 10))
const { enc, sealed, key } = sealFile(BOB_PK, 6n, chunks)
console.log(`enc=${enc} alice=${encap(BOB_PK, 6n)[1]} bob=${decap(enc, BOB_SK)}`)
console.log("key", key.toString("hex"))
sealed.forEach((c, i) => console.log(`chunk ${i + 1}`, c.toString("hex")))

// @step attacks
const verdict = (r: Buffer | null, no: string) => (r === null ? no : "accepted")
console.log("opened:", openFile(BOB_SK, BOB_PK, enc, sealed)!.toString())
const edited = [Buffer.from(sealed[0]), ...sealed.slice(1)]
edited[0][0] ^= 1 // @note One flipped bit in chunk 1.
console.log("edited chunk:", verdict(openFile(BOB_SK, BOB_PK, enc, edited), "rejected"))
console.log("last chunk dropped:", verdict(openFile(BOB_SK, BOB_PK, enc, sealed.slice(0, 2)), "rejected")) // @note Chunks 1 and 2 are untouched, but chunk 2 was not sealed as the last, so its check fails.
console.log("all chunks dropped:", verdict(openFile(BOB_SK, BOB_PK, enc, []), "rejected"))
console.log("chunks swapped:", verdict(openFile(BOB_SK, BOB_PK, enc, [sealed[1], sealed[0], sealed[2]]), "rejected")) // @note The chunk number is in every nonce, so order matters.
console.log("enc 31 (not 8):", verdict(openFile(BOB_SK, BOB_PK, 31n, sealed), "refused")) // @note 31 is 8 on the clock, but it is not a value Bob accepts.
console.log("wrong recipient:", verdict(openFile(7n, pow(G, 7n), enc, sealed), "rejected")) // @note Carol (private 7, public 17) cannot open a package made for Bob.
// @end
