// A stored record: version byte, key id, nonce, ciphertext and tag, sealed with AES-256-GCM from node:crypto.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

const VERSION = 1 // @note The first byte of every record. When the format changes, old and new records can be told apart.

// @step key
// In production the keys come from a KMS or secret manager, never from source code.
const KEYS = new Map<number, Buffer>([[7, randomBytes(32)]]) // @note A key ring: key id to key. A new key gets a new id, so old records still open while new ones use the new key.
// @end

// @step seal
function seal(keyId: number, context: string, plaintext: Buffer): Buffer {
  const header = Buffer.from([VERSION, keyId]) // @note The header is stored in the open. It tells the reader how to open the record.
  const nonce = randomBytes(12) // @note A fresh random nonce for every record. Safe for up to 2^32 records per key.
  const c = createCipheriv("aes-256-gcm", KEYS.get(keyId)!, nonce)
  c.setAAD(Buffer.concat([header, Buffer.from(context)])) // @note The header and the context (which row this belongs to) are sealed too, though neither is encrypted.
  const ct = Buffer.concat([c.update(plaintext), c.final()])
  return Buffer.concat([header, nonce, ct, c.getAuthTag()]) // @note Stored as header, nonce, ciphertext, tag.
}
// @end

// @step open
function openRecord(context: string, blob: Buffer): Buffer {
  if (blob.length < 2 + 12 + 16 || blob[0] !== VERSION || !KEYS.has(blob[1])) throw new Error("rejected") // @note Cheap checks first: long enough to hold a tag, a version we know, a key we have.
  const d = createDecipheriv("aes-256-gcm", KEYS.get(blob[1])!, blob.subarray(2, 14), { authTagLength: 16 }) // @note Pin the tag length. Node otherwise accepts shortened tags.
  d.setAAD(Buffer.concat([blob.subarray(0, 2), Buffer.from(context)])) // @note The header and context must be exactly what was sealed.
  d.setAuthTag(blob.subarray(blob.length - 16))
  return Buffer.concat([d.update(blob.subarray(14, blob.length - 16)), d.final()]) // @note final() throws when the tag does not match. Never use update() output before it.
}
// @end

const blob = seal(7, "row=17", Buffer.from("PAY 100 TO ALICE"))
console.log("blob length       :", blob.length)
console.log("opened            :", openRecord("row=17", blob).toString())

// @step tamper
function tampered(label: string, context: string, data: Buffer) {
  try {
    openRecord(context, data)
    console.log(`${label.padEnd(18)}: accepted`) // @note A failed attack would print rejected. This line is how you find out an attack worked.
  } catch {
    console.log(`${label.padEnd(18)}: rejected`)
  }
}
const flipped = Buffer.from(blob)
flipped[20] ^= 1 // @note One flipped bit inside the ciphertext.
tampered("edited ciphertext", "row=17", flipped)
tampered("moved to row=42", "row=42", blob) // @note A valid record read as if it belonged to another row.
tampered("version set to 2", "row=17", Buffer.concat([Buffer.from([2]), blob.subarray(1)])) // @note An unknown version is refused before any decryption.
tampered("key id set to 8", "row=17", Buffer.concat([blob.subarray(0, 1), Buffer.from([8]), blob.subarray(2)])) // @note A key id we do not hold.
tampered("replayed", "row=17", blob) // @note The same genuine record again. GCM cannot see that it is a copy: stopping replay is the job of your own data (a counter, a date).
// @end
console.log("two seals equal   :", seal(7, "row=17", Buffer.from("PAY 100 TO ALICE")).equals(blob))
