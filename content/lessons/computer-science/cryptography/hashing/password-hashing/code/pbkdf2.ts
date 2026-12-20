// PBKDF2-HMAC-SHA-256 from scratch (RFC 8018 section 5.2), on top of the language's own HMAC.
import { createHmac, pbkdf2Sync } from "node:crypto"

// @step prf
function prf(password: Buffer, data: Buffer): Buffer {
  return createHmac("sha256", password).update(data).digest() // @note The "pseudo-random function": HMAC-SHA-256 keyed with the password. 32 bytes out. It is the only hash call in the whole algorithm.
}
// @end

// @step block
function block(password: Buffer, salt: Buffer, iterations: number, index: number): Buffer {
  const idx = Buffer.alloc(4)
  idx.writeUInt32BE(index)
  let u = prf(password, Buffer.concat([salt, idx])) // @note U1: the salt followed by the block number as 4 bytes. Different blocks start from different inputs.
  const t = Buffer.from(u) // @note T starts as U1 and collects every later U by XOR.
  for (let i = 1; i < iterations; i++) { // @note U1 was the first iteration, so iterations minus one more remain.
    u = prf(password, u) // @note Each U is the HMAC of the one before. This chain cannot be run in parallel: you need U2 to get U3.
    for (let k = 0; k < t.length; k++) t[k] ^= u[k] // @note XOR mixes every U into the answer, so the result depends on every step of the chain.
  }
  return t
}
// @end

// @step derive
function pbkdf2(password: Buffer, salt: Buffer, iterations: number, length: number): Buffer {
  const parts: Buffer[] = []
  let have = 0
  for (let index = 1; have < length; index++) { // @note Block numbers start at 1, not 0. One block is 32 bytes, so 64 bytes costs twice the work.
    const b = block(password, salt, iterations, index)
    parts.push(b)
    have += b.length
  }
  return Buffer.concat(parts).subarray(0, length) // @note Cut the last block to the length asked for.
}
// @end

// @step check
const RFC_7914 = "55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783"
const aliceSalt = Buffer.from("5b1e0c7a9d3f42e8a6c1b07d94e2f358", "hex") // @note Alice's salt from the salting lesson, so the numbers match.
const mine = pbkdf2(Buffer.from("hunter2"), aliceSalt, 1000, 32)
console.log("rfc 7914 c=1  :", pbkdf2(Buffer.from("passwd"), Buffer.from("salt"), 1, 64).toString("hex") === RFC_7914 ? "ok" : "WRONG") // @note The published test vector from RFC 7914 section 11.
console.log("alice, 1000   :", mine.toString("hex"))
console.log("library agrees:", mine.equals(pbkdf2Sync("hunter2", aliceSalt, 1000, 32, "sha256")) ? "True" : "False") // @note Always check your own version against a library. Never ship your own.
// @end
