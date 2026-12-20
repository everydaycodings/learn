// A short key stretched into a long keystream, with a tag that catches changes: AES-256-GCM from Node's crypto module.
import { createCipheriv, createDecipheriv } from "node:crypto"

// @step setup
// The example key: 32 fixed bytes so every run prints the same numbers. A real key comes from crypto.randomBytes(32).
const key = Buffer.from(Array.from({ length: 32 }, (_, i) => i)) // @note 32 bytes. This one short key covers a message of any length. A one-time pad would need a key as long as the message.

function gcmSeal(nonce: Buffer, data: Buffer): Buffer {
  const c = createCipheriv("aes-256-gcm", key, nonce)
  return Buffer.concat([c.update(data), c.final(), c.getAuthTag()])
}
function gcmOpen(nonce: Buffer, sealed: Buffer): Buffer {
  const d = createDecipheriv("aes-256-gcm", key, nonce)
  d.setAuthTag(sealed.subarray(sealed.length - 16))
  return Buffer.concat([d.update(sealed.subarray(0, sealed.length - 16)), d.final()]) // @note final() throws if the tag does not match.
}

class Sender {
  private prefix = Buffer.alloc(4) // @note Four bytes that name this sender, so two senders sharing a key never build the same nonce.
  private counter = 0n
  constructor(id: number) {
    this.prefix.writeUInt32BE(id)
  }
  nonce(): Buffer {
    const n = Buffer.alloc(12)
    this.prefix.copy(n) // @note 12 bytes: sender, then a counter that only goes up.
    n.writeBigUInt64BE(this.counter, 4)
    this.counter++ // @note Moves on before anything is sent. This counter lives in memory, so a restart would begin again at 0: real code saves the new value to disk before using the nonce.
    return n
  }
  seal(message: Buffer): [Buffer, Buffer] {
    const n = this.nonce()
    return [n, gcmSeal(n, message)]
  }
}
// @end

const xorBuf = (a: Buffer, b: Buffer) => Buffer.from(a.subarray(0, Math.min(a.length, b.length)).map((x, i) => x ^ b[i]))

// @step long
const longMessage = Buffer.from("ATTACK AT DAWN. ".repeat(63).slice(0, 1000))
const sender = new Sender(1)
const [nonce1, sealed] = sender.seal(longMessage)
console.log("key bytes      :", key.length)
console.log("message bytes  :", longMessage.length)
console.log("ciphertext+tag :", sealed.length) // @note The ciphertext is as long as the message, plus a 16-byte tag.
console.log("opened intact  :", gcmOpen(nonce1, sealed).equals(longMessage))
// @end

// @step tamper
const forged = Buffer.from(sealed)
forged[0] ^= 1 // @note Flip one bit. With a bare one-time pad this would quietly change the message.
try {
  gcmOpen(nonce1, forged)
} catch { // @note The tag no longer matches, so nothing is returned.
  console.log("tampered       : rejected")
}
// @end

// @step nonce
const nonce2 = sender.nonce()
console.log("nonce 1        :", nonce1.toString("hex"))
console.log("nonce 2        :", nonce2.toString("hex")) // @note Never twice under one key: the counter moves on every message.
// @end

// @step reuse
// The mistake. Two messages sealed under the same key and the same nonce, like a pad used twice.
const m1 = Buffer.from("ATTACK THE NORTH BRIDGE AT DAWN"), m2 = Buffer.from("HOLD THE RIVER ROAD UNTIL NOON!")
const bad = sender.nonce(), fresh = sender.nonce()
const c1 = gcmSeal(bad, m1), c2 = gcmSeal(bad, m2)
const x = xorBuf(c1, c2).subarray(0, m1.length) // @note Same key and nonce, same keystream: it cancels, as the pad did.
console.log("same nonce, c1 xor c2 = m1 xor m2 :", x.equals(xorBuf(m1, m2)))
console.log("attacker knows m1, reads m2       :", xorBuf(x, m1).toString())
const y = xorBuf(c1, gcmSeal(fresh, m2)).subarray(0, m1.length) // @note A fresh nonce gives a fresh keystream.
console.log("fresh nonce, attacker reads m2    :", xorBuf(y, m1).equals(m2))
// @end
