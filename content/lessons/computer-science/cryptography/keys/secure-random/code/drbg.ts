// HMAC-DRBG with SHA-256, as in NIST SP 800-90A section 10.1.2. For learning only: never use it as your random source.
import { createHmac } from "node:crypto"

const mac = (key: Buffer, data: Buffer) => createHmac("sha256", key).update(data).digest()

class HmacDrbg {
  k = Buffer.alloc(32) // @note The key starts as 32 zero bytes.
  v = Buffer.alloc(32, 1) // @note V starts as 32 bytes of 01.

  // @step update
  update(data: Buffer = Buffer.alloc(0)) {
    this.k = mac(this.k, Buffer.concat([this.v, Buffer.from([0]), data])) // @note Mix the data into the key. With no data, this still replaces the key.
    this.v = mac(this.k, this.v) // @note The value V is the part that gets turned into output.
    if (data.length) { // @note With data, the standard runs the same two lines again with a 01 byte.
      this.k = mac(this.k, Buffer.concat([this.v, Buffer.from([1]), data]))
      this.v = mac(this.k, this.v)
    }
  }
  // @end

  // @step instantiate
  constructor(entropy: Buffer, nonce: Buffer, personal: Buffer = Buffer.alloc(0)) {
    this.update(Buffer.concat([entropy, nonce, personal])) // @note The secret seed is mixed in. From now on, the state depends on it.
  }
  // @end

  // @step generate
  generate(n: number): Buffer {
    const parts: Buffer[] = []
    for (let len = 0; len < n; len += 32) { // @note Each block of output is one HMAC of the last block.
      this.v = mac(this.k, this.v)
      parts.push(this.v)
    }
    this.update() // @note Replace K and V before returning, so the state that made this output is gone.
    return Buffer.concat(parts).subarray(0, n)
  }
  // @end

  // @step reseed
  reseed(entropy: Buffer) {
    this.update(entropy) // @note Fresh entropy goes through the same update, so a state that leaked is repaired.
  }
  // @end
}

// @step demo
const entropy = Buffer.from("ca851911349384bffe89de1cbdc46e6831e44d34a4fb935ee285dd14b71a7488", "hex") // @note The first test vector of NIST's HMAC_DRBG file for SHA-256, with no reseed.
const nonce = Buffer.from("659ba96c601dc69fc902940805ec0ca8", "hex")
const expected = "e528e9abf2dece54d47c7e75e5fe302149f817ea9fb4bee6f4199697d04d5b89d54fbb978a15b5c443c9ec21036d2460b6f73ebad0dc2aba6e624abf07745bc107694bb7547bb0995f70de25d6b29e2d3011bb19d27676c07162c8b5ccde0668961df86803482cb37ed6d5c0bb8d50cf1f50d476aa0458bdaba806f48be9dcb8"
const d = new HmacDrbg(entropy, nonce)
d.generate(128) // @note The test lists only the output of the second call.
const keyBefore = d.k
const second = d.generate(128)
console.log("cavp count 0 :", second.toString("hex") === expected ? "ok" : "WRONG")
console.log("second output:", second.subarray(0, 8).toString("hex"), "...")
console.log("key replaced :", d.k.equals(keyBefore) ? "no" : "yes")
const a = new HmacDrbg(entropy, nonce).generate(32)
const b = new HmacDrbg(entropy, nonce).generate(32)
const flipped = Buffer.from(entropy)
flipped[0] ^= 1 // @note The same seed with one bit flipped.
const c = new HmacDrbg(flipped, nonce).generate(32)
console.log("same seed    :", a.equals(b) ? "same output" : "different output")
console.log("one bit off  :", a.equals(c) ? "same output" : "different output")
// @end
