// The same message encoded, hashed and encrypted with Node's built-in libraries.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

const message = Buffer.from("Hi Bob")

// @step encode
const encoded = message.toString("base64") // @note Encoding: a different spelling of the same bytes. There is no key anywhere.
const decoded = Buffer.from(encoded, "base64") // @note Anyone can undo it. Node skips characters it does not know, so check input you did not make yourself.
// @end

// @step hash
const digest = createHash("sha256").update(message).digest("hex") // @note Hashing: 32 bytes written as 64 hex characters. There is no function that goes back.
// @end

// @step encrypt
function sealWithNonce(key: Buffer, nonce: Buffer, plain: Buffer): Buffer {
  // Only the demo below calls this with a nonce it chose itself. Real code calls seal().
  const c = createCipheriv("aes-128-gcm", key, nonce)
  return Buffer.concat([nonce, c.update(plain), c.final(), c.getAuthTag()]) // @note Nonce, then ciphertext, then a 16-byte tag. AES-GCM checks the tag when it decrypts.
}
// @end

// @step nonce
function seal(key: Buffer, plain: Buffer): Buffer {
  return sealWithNonce(key, randomBytes(12), plain) // @note A fresh random 12-byte nonce for every message. This is the function real code uses.
}
// @end

// @step open
function unseal(key: Buffer, blob: Buffer): Buffer | null {
  try {
    const d = createDecipheriv("aes-128-gcm", key, blob.subarray(0, 12))
    d.setAuthTag(blob.subarray(blob.length - 16)) // @note The tag is the last 16 bytes.
    return Buffer.concat([d.update(blob.subarray(12, blob.length - 16)), d.final()]) // @note final() throws when the key is wrong or anything changed, so nothing is returned.
  } catch {
    return null
  }
}
// @end

// @step show
const key = Buffer.from(Array.from({ length: 16 }, (_, i) => i)) // @note A demo key, printed on this page, so it protects nothing. Real keys come from a secure random generator.
const fixedNonce = Buffer.concat([Buffer.alloc(11), Buffer.from([1])]) // @note Fixed ONLY so the output below is the same every run. Never choose nonces like this in real code.
console.log("message    :", message.toString())
console.log("encoded    :", encoded)
console.log("decoded    :", decoded.toString(), "(no key needed)")
console.log("hashed     :", digest)
console.log("hash again :", createHash("sha256").update(message).digest("hex") === digest ? "same" : "different")
const blob = sealWithNonce(key, fixedNonce, message)
console.log("encrypted  :", blob.toString("hex"))
console.log("right key  :", unseal(key, blob)!.toString())
console.log("wrong key  :", unseal(Buffer.alloc(16), blob) === null ? "rejected" : "opened")
console.log("two real seals differ :", seal(key, message).equals(seal(key, message)) ? "no" : "yes")
// @end
