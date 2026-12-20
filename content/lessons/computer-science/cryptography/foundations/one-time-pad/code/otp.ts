// The one-time pad: XOR with a key as long as the message, and a pad book that never gives out a byte twice.

// @step xor
function xor(a: Uint8Array, b: Uint8Array): Uint8Array {
  if (a.length !== b.length) throw new Error("lengths differ")
  return a.map((x, i) => x ^ b[i]) // @note Each result byte is one message byte XOR one key byte.
}

function encrypt(message: Uint8Array, pad: Uint8Array): Uint8Array {
  if (pad.length < message.length) throw new Error("pad is shorter than the message") // @note A short key would have to repeat. That breaks the guarantee, so refuse.
  return xor(message, pad.slice(0, message.length))
}
const decrypt = encrypt // @note XOR with the same bytes undoes itself, so locking and unlocking are one function.
// @end

// @step book
class PadBook {
  private pad: Uint8Array
  private used: boolean[]
  constructor(pad: Uint8Array) {
    this.pad = pad.slice()
    this.used = Array.from(pad, () => false) // @note One flag per pad byte. A byte is used at most once.
  }
  get left() {
    return this.used.filter((u) => !u).length
  }
  take(offset: number, n: number): Uint8Array {
    if (offset < 0 || offset + n > this.pad.length || this.used.slice(offset, offset + n).some(Boolean)) {
      throw new Error("those pad bytes are used or missing") // @note Checked before anything changes, so a refusal burns nothing.
    }
    const key = this.pad.slice(offset, offset + n)
    this.used.fill(true, offset, offset + n)
    this.pad.fill(0, offset, offset + n) // @note Wipe the byte. A copy that stays around is a copy someone can steal.
    return key
  }
  seal(message: Uint8Array): [number, Uint8Array] {
    const offset = this.used.indexOf(false) // @note The first unused byte. The offset travels with the message, in the clear.
    return [offset, xor(message, this.take(offset, message.length))]
  }
  open(offset: number, cipher: Uint8Array): Uint8Array {
    return xor(cipher, this.take(offset, cipher.length)) // @note The receiver burns the same bytes on its own copy.
  }
}
// @end

// The example pad: 24 fixed bytes so every run prints the same numbers. A real pad comes from a physical random source.
const PAD = Buffer.from("9c2ed157b3680866e33c5f695d9309b341f3f43c657ce59c", "hex")
const message = Buffer.from("ATTACK"), other = Buffer.from("DEFEND")
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex")
const str = (b: Uint8Array) => Buffer.from(b).toString()

// @step lock
const c = encrypt(message, PAD)
console.log("ciphertext     :", hex(c))
console.log("decrypted      :", str(decrypt(c, PAD)))
// @end

// @step fake
const fake = xor(c, other) // @note The key that "proves" the ciphertext says DEFEND. Any message of the same length has one.
console.log("key for DEFEND :", hex(fake))
console.log("opens as       :", str(decrypt(c, fake)))
// @end

// @step short
try {
  encrypt(message, PAD.subarray(0, 3))
} catch {
  console.log("short pad      : refused")
}
// @end

// @step send
const alice = new PadBook(PAD), bob = new PadBook(PAD) // @note Each side holds a copy of the same pad.
for (const text of [message, other]) {
  const [offset, sealed] = alice.seal(text)
  console.log("sent at offset :", offset, "bob read", str(bob.open(offset, sealed)))
}
console.log("bytes left     :", alice.left)
try {
  bob.open(0, c)
} catch {
  console.log("used pad again : refused") // @note Replaying the first message, or reusing its bytes, is refused by the receiver too.
}
// @end

// @step reuse
// The mistake the book prevents: two messages locked with the same pad bytes.
const c1 = encrypt(message, PAD), c2 = encrypt(other, PAD)
const x = xor(c1, c2) // @note The pad cancels. What is left is the first message XOR the second.
console.log("c1 xor c2 = m1 xor m2 :", hex(x) === hex(xor(message, other)))
console.log("read m2 from m1:", str(xor(x, message))) // @note Anyone who knows or guesses one message reads the other, with no key.
// @end
