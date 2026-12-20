// ChaCha20-Poly1305 with Node's built-in crypto module (OpenSSL underneath).
import { createCipheriv, createDecipheriv } from "node:crypto"

// @step setup
// The test values from RFC 8439 section 2.8.2, so the output can be compared with the standard.
// In a real program the key comes from crypto.randomBytes(32) and every message gets 12 fresh random bytes.
const key = Buffer.from(Array.from({ length: 32 }, (_, i) => 0x80 + i)) // @note 32 bytes. The only secret in the program.
const nonce = Buffer.from("070000004041424344454647", "hex") // @note 12 bytes. Not secret, but it must never repeat under one key.
const aad = Buffer.from("50515253c0c1c2c3c4c5c6c7", "hex") // @note Associated data: sent in the clear but protected by the tag.
const message = Buffer.from("Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.")

function seal(nonce: Buffer, data: Buffer, aad: Buffer): { ciphertext: Buffer; tag: Buffer } {
  const c = createCipheriv("chacha20-poly1305", key, nonce, { authTagLength: 16 }) // @note The name of the cipher is all it takes.
  c.setAAD(aad)
  const ciphertext = Buffer.concat([c.update(data), c.final()])
  return { ciphertext, tag: c.getAuthTag() }
}
function open(nonce: Buffer, ciphertext: Buffer, tag: Buffer, aad: Buffer): Buffer {
  const d = createDecipheriv("chacha20-poly1305", key, nonce, { authTagLength: 16 })
  d.setAAD(aad)
  d.setAuthTag(tag) // @note The tag goes in before decryption ends.
  return Buffer.concat([d.update(ciphertext), d.final()]) // @note final() throws if the tag does not match.
}
// @end

// @step seal
const sealed = seal(nonce, message, aad)
console.log("ciphertext:", sealed.ciphertext.toString("hex"))
console.log("tag:", sealed.tag.toString("hex")) // @note Poly1305 over the associated data and the ciphertext. RFC 8439 gives 1ae10b59...0691 for this input.
// @end

// @step open
console.log("opened:", open(nonce, sealed.ciphertext, sealed.tag, aad).toString()) // @note Checks the tag first, and only then returns the message.
// @end

// @step tamper
const forged = Buffer.from(sealed.ciphertext)
forged[0] ^= 1 // @note Flip one bit of the ciphertext.
try {
  open(nonce, forged, sealed.tag, aad)
} catch { // @note Any change to ciphertext, tag, nonce or associated data ends up here.
  console.log("tampered: rejected")
}
try {
  open(nonce, sealed.ciphertext, sealed.tag, Buffer.from("other"))
} catch {
  console.log("wrong associated data: rejected")
}
// @end

// @step reuse
// The mistake. Two different messages sealed under the same key and the same nonce.
const p1 = Buffer.from("meet me at the bridge at nine"), p2 = Buffer.from("the vault opens at midnight!!")
const c1 = seal(nonce, p1, Buffer.alloc(0)).ciphertext // @note Same key, same nonce: the same keystream is XORed into both messages.
const c2 = seal(nonce, p2, Buffer.alloc(0)).ciphertext
const x = c1.map((b, i) => b ^ c2[i]) // @note The keystream cancels. What is left is the first message XOR the second.
console.log("xor of ciphertexts equals xor of messages:", Buffer.compare(x, p1.map((b, i) => b ^ p2[i])) === 0)
console.log("second message from the first:", Buffer.from(x.map((b, i) => b ^ p1[i])).toString()) // @note Anyone who guesses or knows one message reads the other.
// @end
