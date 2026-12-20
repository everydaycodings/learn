// Session keys: two direction keys and a nonce base from one shared secret, with Node's built-in HKDF.
import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto"

const SECRET = Buffer.from("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02", "hex") // the 32 bytes both sides agreed on
const SALT = Buffer.from("salt-8e31c2a7d4") // public; in real use fresh and random, or the handshake's own values

// @step library
const derive = (secret: Buffer, salt: Buffer, label: string, length: number): Buffer =>
  Buffer.from(hkdfSync("sha256", secret, salt, label, length)) // @note The library does extract and expand. The label (info) says what the bytes are for.

const sessionKeys = (secret: Buffer): Buffer[] => [
  derive(secret, SALT, "example v1 client to server key", 32), // @note One label per job: the client's sending key,
  derive(secret, SALT, "example v1 server to client key", 32), // @note the server's sending key,
  derive(secret, SALT, "example v1 nonce base", 12), // @note and 12 bytes to build nonces from.
]

// @end

// @step derive
const [c2s, s2c, nonce] = sessionKeys(SECRET)
console.log("c2s                      :", c2s.toString("hex"))
console.log("s2c                      :", s2c.toString("hex"))
console.log("nonce base               :", nonce.toString("hex"))
// @end

// @step agree
const other = sessionKeys(Buffer.from(SECRET)) // @note The other side has its own copy of the secret and runs the same code. Nothing else is sent.
console.log("other side agrees        :", other.every((k, i) => k.equals([c2s, s2c, nonce][i])) ? "yes" : "no")
console.log("c2s equals s2c           :", c2s.equals(s2c) ? "yes" : "no") // @note Different labels, so the two directions never share a key.
// @end

// @step reflect
const tag = (key: Buffer, msg: string): Buffer => createHmac("sha256", key).update(msg).digest()
const accepts = (key: Buffer, msg: string, t: Buffer): boolean => timingSafeEqual(tag(key, msg), t)

const msg = "pay=100&to=alice"
const sent = tag(c2s, msg) // @note The client's message, sealed with the client's sending key. An attacker records it and sends it back to the client.
console.log("reflected, one key       :", accepts(c2s, msg, sent) ? "accepted" : "rejected") // @note If one key served both directions, the client would check it with that key and accept its own message.
console.log("reflected, two keys      :", accepts(s2c, msg, sent) ? "accepted" : "rejected") // @note The client checks incoming messages with the server's key, so its own seal fails.
// @end

// @step wrong
const flipped = Buffer.from(SECRET)
flipped[0] ^= 1 // @note One bit of the secret changed.
const w = sessionKeys(flipped)
console.log("one bit flipped, all differ:", w.every((k, i) => !k.equals([c2s, s2c, nonce][i])) ? "yes" : "no")
// @end

// @step files
const MAIN = Buffer.from("c3a1f07d52e9b68410dc9a2f7be3145d8e60a9c7f2b4351d0e8a6c93b7f2d541", "hex")
const SALT_A = Buffer.from("1d4be07a93c52f68a0e1b7d34c9f5028", "hex")
const SALT_B = Buffer.from("e8f25a0c71b39d46c2a8e5f01b7d3694", "hex")
const keyA = derive(MAIN, SALT_A, "file key v1", 32) // @note A fresh key for each file: the main key, a random salt stored beside the file, and a fixed label.
const keyB = derive(MAIN, SALT_B, "file key v1", 32)
console.log("file key A               :", keyA.toString("hex"))
console.log("file key B               :", keyB.toString("hex"))
console.log("file A again             :", derive(MAIN, SALT_A, "file key v1", 32).equals(keyA) ? "same key" : "different") // @note Opening the file later: read the salt, derive again.
// @end
