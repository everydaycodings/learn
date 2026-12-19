// Day-to-day use: seal and open a record with AES-256-GCM from node:crypto.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

// @step key
// In production the key comes from a KMS or secret manager, never from source code.
const key = randomBytes(32) // @note 32 random bytes from the operating system. This is the only secret.
// @end

// @step seal
function seal(recordId: string, plaintext: Buffer): Buffer {
  const nonce = randomBytes(12) // @note A fresh random nonce for every message. Reusing one with the same key breaks GCM.
  const c = createCipheriv("aes-256-gcm", key, nonce)
  c.setAAD(Buffer.from(recordId)) // @note The record id is authenticated, not encrypted.
  const ct = Buffer.concat([c.update(plaintext), c.final()])
  return Buffer.concat([nonce, ct, c.getAuthTag()]) // @note Output is nonce || ciphertext || 16-byte tag.
}
// @end

// @step open
function open(recordId: string, blob: Buffer): Buffer {
  if (blob.length < 12 + 16) throw new Error("rejected") // @note Reject truncated input first. A short blob cannot hold a full tag.
  const d = createDecipheriv("aes-256-gcm", key, blob.subarray(0, 12), { authTagLength: 16 }) // @note Pin the tag length. Node otherwise accepts shortened tags.
  d.setAAD(Buffer.from(recordId))
  d.setAuthTag(blob.subarray(blob.length - 16))
  return Buffer.concat([d.update(blob.subarray(12, blob.length - 16)), d.final()]) // @note final() throws when the tag does not match. Do not use update() output before it.
}
// @end

const blob = seal("record:7", Buffer.from("PAY 100 TO ALICE"))
console.log("opened:", open("record:7", blob).toString())

// @step tamper
const forged = Buffer.from(blob)
forged[14] ^= 1 // @note Flip one bit of the ciphertext.
for (const [id, data] of [["record:7", forged], ["record:8", blob]] as const) { // @note A flipped bit, and a valid blob moved to another record. Both fail.
  try {
    open(id, data)
  } catch {
    console.log("tampered: rejected") // @note One error for every failure, so callers cannot tell which check failed.
  }
}
// @end
