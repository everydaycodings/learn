// Ed25519 with Node's built-in crypto module. Run with: node ed25519.ts
// The seed is the private key of RFC 8032 section 7.1, test 1, so the public key can be checked against the RFC. Real keys come from a random generator.
import { createPrivateKey, createPublicKey, sign, verify } from "node:crypto"

const SEED = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60"
const message = Buffer.from("pay Bob 5")

// @step key
const pkcs8 = Buffer.from("302e020100300506032b657004220420" + SEED, "hex") // @note Node wants a key in a wrapper format. This fixed 16-byte header says "Ed25519 private key, 32 bytes follow".
const privateKey = createPrivateKey({ key: pkcs8, format: "der", type: "pkcs8" }) // @note The private key is 32 bytes. Ed25519 hashes it into the secret scalar and a second secret used to make nonces.
const publicKey = createPublicKey(privateKey)
const publicBytes = publicKey.export({ format: "der", type: "spki" }).subarray(-32) // @note The public key is the last 32 bytes of its wrapper: one curve point, packed.
console.log("public key       :", publicBytes.toString("hex"))
// @end

// @step sign
const signature = sign(null, message, privateKey) // @note The first argument is null because Ed25519 picks its own hash. There is no nonce to supply: it is derived from the key and the message.
console.log("signature        :", signature.toString("hex")) // @note 64 bytes: the point R (32 bytes) and the number s (32 bytes).
console.log("signed twice, same bytes:", sign(null, message, privateKey).equals(signature) ? "True" : "False") // @note The nonce is not random, so the signature is the same every time. That removes the risk of a bad random generator.
// @end

// @step verify
const check = (sig: Buffer, msg: Buffer) => (verify(null, msg, publicKey, sig) ? "True" : "False") // @note verify returns true or false. Always test it: ignoring it accepts every forgery.
console.log("genuine message  :", check(signature, message))
// @end

// @step tamper
console.log("changed message  :", check(signature, Buffer.from("pay Bob 50"))) // @note One more character and the check fails.
const flipped = Buffer.from(signature)
flipped[63] ^= 1
console.log("changed signature:", check(flipped, message)) // @note One flipped bit in s fails it too.
// @end
