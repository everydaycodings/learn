// The symmetric-key ratchet from scratch: a chain key, and one HMAC-SHA-256 for each thing it makes.
// One HMAC with the constant 1 gives a message key, one with the constant 2 gives the next chain key (Signal Double Ratchet, section 5.2).
import { createHash, createHmac } from "node:crypto"

const hex = (b: Buffer) => b.toString("hex")

// @step hmac
const hmac = (key: Buffer, data: Buffer) => createHmac("sha256", key).update(data).digest() // @note HMAC-SHA-256 from the library. The next line checks it on a published test case.
console.log(`rfc 4231 case 2 : ${hex(hmac(Buffer.from("Jefe"), Buffer.from("what do ya want for nothing?"))) === "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843" ? "ok" : "WRONG"}`)
// @end

// @step chain
const step = (ck: Buffer) => ({ mk: hmac(ck, Buffer.from([1])), next: hmac(ck, Buffer.from([2])) }) // @note Two different constants give two unrelated-looking outputs from one chain key. With the same constant for both, the message key would also be the next chain key.
function keysFrom(ck: Buffer, count: number): { mk: Buffer; ck: Buffer }[] {
  const out = []
  for (let n = 0; n < count; n++) { const s = step(ck); out.push({ mk: s.mk, ck }); ck = s.next } // @note The old chain key is dropped as soon as the next one exists. That is the whole of forward secrecy for the chain.
  return out
}
// @end

// @step thief
const start = createHash("sha256").update("ratchet test shared secret").digest() // stands for the secret the two phones agreed
const real = keysFrom(start, 13)
console.log(`chain key 0     : ${hex(start)}`)
for (let n = 0; n < 3; n++) console.log(`message key ${n}   : ${hex(real[n].mk)}`)
const stolen = real[3].ck // @note The thief copies the chain key as it stands after three messages.
console.log(`chain key 3     : ${hex(stolen)}`)
const theirs = keysFrom(stolen, 10) // @note From the stolen chain key the thief can run the same steps forward.
const later = theirs.every((k, i) => k.mk.equals(real[3 + i].mk))
const earlier = theirs.some((k) => real.slice(0, 3).some((r) => r.mk.equals(k.mk)))
console.log(`thief, keys 3 to 12 equal the real ones : ${later ? "yes" : "no"}`)
console.log(`thief, any of them equals key 0, 1 or 2 : ${earlier ? "yes" : "no"}`) // @note Going back would mean running HMAC backwards, which nobody knows how to do.
// @end
