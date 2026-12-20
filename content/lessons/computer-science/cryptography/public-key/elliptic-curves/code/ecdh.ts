// P-256 key agreement with Node's built-in crypto. Run with: node ecdh.ts
// The private keys are the ones in RFC 5903 section 8.1, so the answer can be checked against the RFC. Real keys come from a random generator.
import { createECDH } from "node:crypto"

const ALICE = "C88F01F510D9AC3F70A292DAA2316DE544E9AAB8AFE84049C62A9C57862D1433"
const BOB = "C6EF9C5D78AE012A011164ACB397CE2088685D8F06BF9BE0B283AB46476BEE53"

// @step keys
const alice = createECDH("prime256v1") // @note P-256 under its other names: prime256v1 and secp256r1. A name picks all its numbers.
const bob = createECDH("prime256v1")
alice.setPrivateKey(Buffer.from(ALICE, "hex")) // @note The private key is just a number. Setting it lets the library hop the generator that many times.
bob.setPrivateKey(Buffer.from(BOB, "hex"))
const alicePub = alice.getPublicKey() // @note The standard way to send a point: 04, then x and y as 32 bytes each, 65 bytes in all.
const bobPub = bob.getPublicKey()
console.log("alice public x:", alicePub.subarray(1, 33).toString("hex"))
console.log("bob public x  :", bobPub.subarray(1, 33).toString("hex"))
// @end

// @step agree
const secretA = alice.computeSecret(bobPub) // @note Alice hops Bob's point her private-key times. Only the x coordinate comes back, 32 bytes. Node also checks the point is on the curve.
const secretB = bob.computeSecret(alicePub) // @note Bob does the same with Alice's point and lands on the same place.
console.log("alice secret  :", secretA.toString("hex"))
console.log("bob secret    :", secretB.toString("hex"))
console.log("match         :", secretA.equals(secretB) ? "True" : "False")
// @end

// @step validate
const bad = Buffer.from(bobPub)
bad[64] ^= 1 // @note Change the last bit of y. The point no longer lies on the curve.
try {
  alice.computeSecret(bad)
} catch { // @note A good library throws here. Code that skips this check is open to the invalid-curve attack.
  console.log("off-curve     : rejected")
}
// @end
