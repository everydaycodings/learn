// AES-256-GCM with WebCrypto, built into Node, browsers, Deno and Bun. No imports needed.
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex") // @note Tiny helper so we can print raw bytes.

// @step key
// In production the key comes from a KMS or secret manager, never from source code.
const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]) // @note A random 256-bit key from the platform CSPRNG. This is the only secret in the program.
// @end

const message = new TextEncoder().encode("transfer $100 to alice") // @note GCM works on bytes, so text is encoded as UTF-8 first.
const additionalData = new TextEncoder().encode("user:42") // @note Associated data is authenticated but NOT encrypted. Binds the message to its context.

// @step nonce
const iv = crypto.getRandomValues(new Uint8Array(12)) // @note A fresh random 96-bit nonce for every message. Reusing one with the same key breaks GCM completely.
// @end

// @step encrypt
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData, tagLength: 128 }, key, message)) // @note Returns ciphertext with the 16-byte tag already appended. Always ask for the full 128-bit tag.
const sealed = new Uint8Array([...iv, ...ct]) // @note Prepend the nonce: nonce || ciphertext || tag. This is what you store or send.
console.log("sealed   :", hex(sealed)) // @note The nonce is not secret, it only has to be unique.
// @end

const open = (s: Uint8Array) =>
  crypto.subtle.decrypt({ name: "AES-GCM", iv: s.slice(0, 12), additionalData, tagLength: 128 }, key, s.slice(12)) // @note Split the nonce off the front. The tag is verified before any plaintext is returned.

// @step decrypt
console.log("decrypted:", new TextDecoder().decode(await open(sealed))) // @note Same text we started with, and we know nobody altered it.
// @end

// @step tamper
const forged = sealed.slice() // @note A copy, so we can play the attacker.
forged[15] ^= 1 // @note Flip a single bit inside the ciphertext.
try {
  await open(forged) // @note The tag no longer matches, so decryption refuses to produce anything.
} catch {
  console.log("tampered : authentication failed") // @note WebCrypto throws an OperationError, deliberately vague. Reject the message and move on.
}
// @end
