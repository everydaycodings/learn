// X25519 key agreement with node:crypto (OpenSSL), then a session key made with HKDF-SHA-256.
import { createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, type KeyObject } from "node:crypto"

// @step generate
const alice = generateKeyPairSync("x25519") // @note A fresh secret from the operating system's random generator. A new one for every connection.
const bob = generateKeyPairSync("x25519") // @note Bob does the same on his side.
const raw = (k: KeyObject) => Buffer.from(k.export({ format: "jwk" }).x!, "base64url") // @note The public key as 32 plain bytes.
const aliceBytes = raw(alice.publicKey) // @note 32 bytes. This is the only thing Alice sends.
const bobBytes = raw(bob.publicKey) // @note 32 bytes from Bob.
const fromBytes = (b: Buffer) => createPublicKey({ key: { kty: "OKP", crv: "X25519", x: b.toString("base64url") }, format: "jwk" })
// @end

// @step exchange
const aliceSecret = diffieHellman({ privateKey: alice.privateKey, publicKey: fromBytes(bobBytes) }) // @note Alice's secret times Bob's public value. OpenSSL throws if the result is all zeros.
const bobSecret = diffieHellman({ privateKey: bob.privateKey, publicKey: fromBytes(aliceBytes) }) // @note Bob's secret times Alice's public value gives the same 32 bytes.
console.log("agreed:", aliceSecret.equals(bobSecret))
// @end

// @step derive
const sessionKey = (secret: Buffer) =>
  Buffer.from(hkdfSync("sha256", secret, Buffer.alloc(0), Buffer.concat([Buffer.from("dh lesson v1"), aliceBytes, bobBytes]), 32)) // @note HKDF with SHA-256, 32 bytes out: the size of an AES-256 or ChaCha20 key. The label and both public values tie the key to this exact exchange.

const key = sessionKey(aliceSecret) // @note Never use the raw shared secret as a key. Always run it through a key derivation function.
console.log("same key:", key.equals(sessionKey(bobSecret)), "length:", key.length)
// @end

// @step reject
try {
  diffieHellman({ privateKey: alice.privateKey, publicKey: fromBytes(Buffer.alloc(32)) }) // @note A hostile "public value" of 32 zero bytes. It has tiny order, so the result would be all zeros whatever Alice's secret is.
  console.log("rejected: false")
} catch {
  console.log("rejected: true") // @note The library refuses. If yours does not, check the result yourself and abort when every byte is zero.
}
// @end
