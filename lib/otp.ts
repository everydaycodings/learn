// The one-time pad and its two classic failures, written for readability. Every number in the one-time pad lesson comes from here.
// Checked in lib/__checks__/otp.check.ts: XOR facts, the "any message fits" proof, reuse, tampering, and the counting arguments.
export type Bytes = number[]

export const toHex = (b: Bytes) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
export const fromHex = (s: string): Bytes => (s.replace(/\s+/g, "").match(/../g) ?? []).map((h) => parseInt(h, 16))
/** Plain ASCII: one byte per character. Anything above 255 is not supported. */
export const text = (s: string): Bytes => Array.from(s, (c) => c.charCodeAt(0))
/** Bytes as text; unprintable bytes show as a middle dot. */
export const show = (b: Bytes) => b.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : "·")).join("")
export const isLetterOrSpace = (x: number) => x === 32 || (x >= 65 && x <= 90) || (x >= 97 && x <= 122)

/** XOR two equal-length lists of bytes. */
export function xor(a: Bytes, b: Bytes): Bytes {
  if (a.length !== b.length) throw new Error("lengths differ")
  return a.map((x, i) => x ^ b[i])
}

/** Lock a message with a pad. A pad shorter than the message is refused (null); extra pad bytes are not used. */
export function encrypt(message: Bytes, pad: Bytes): Bytes | null {
  if (pad.length < message.length) return null
  return message.map((x, i) => x ^ pad[i])
}
export const decrypt = encrypt

/** The key that turns this ciphertext into any message you like of the same length. */
export const keyFor = (cipher: Bytes, wanted: Bytes): Bytes => xor(cipher, wanted)

/** A pad book: sender and receiver each hold a copy. Every byte can be taken once, then it is wiped. */
export class PadBook {
  private pad: Bytes
  private used: boolean[]
  constructor(pad: Bytes) {
    this.pad = pad.slice()
    this.used = pad.map(() => false)
  }
  get left() { return this.used.filter((u) => !u).length }
  /** n bytes starting at offset, or null if any were used before or the book is too short. */
  take(offset: number, n: number): Bytes | null {
    if (!Number.isInteger(offset) || offset < 0 || n < 0 || offset + n > this.pad.length) return null
    for (let i = offset; i < offset + n; i++) if (this.used[i]) return null
    const key = this.pad.slice(offset, offset + n)
    for (let i = offset; i < offset + n; i++) { this.used[i] = true; this.pad[i] = 0 }
    return key
  }
  /** Sender side: use the first unused bytes. Returns where they were, so the receiver can use the same ones. */
  seal(message: Bytes): { offset: number; cipher: Bytes } | null {
    const offset = this.used.indexOf(false)
    if (offset < 0) return null
    const key = this.take(offset, message.length)
    return key && { offset, cipher: xor(message, key) }
  }
  open(offset: number, cipher: Bytes): Bytes | null {
    const key = this.take(offset, cipher.length)
    return key && xor(cipher, key)
  }
}

/** XOR of two ciphertexts made with the same pad: the pad cancels. */
export const leak = (c1: Bytes, c2: Bytes) => xor(c1, c2)
/** Guess that the first message holds `guess` at position `at`; this is what the second message would hold there. */
export const crib = (leaked: Bytes, guess: Bytes, at: number): Bytes => guess.map((g, i) => leaked[at + i] ^ g)

/** Change a message you know without knowing the pad: XOR the difference into the ciphertext. */
export const tamper = (cipher: Bytes, known: Bytes, wanted: Bytes): Bytes => xor(cipher, xor(known, wanted))

/** The running example. The pad is a fixed list so every number can be matched; a real pad comes from a physical random source. */
export const PAD: Bytes = [156, 46, 209, 87, 179, 104, 8, 102, 227, 60, 95, 105, 93, 147, 9, 179, 65, 243, 244, 60, 101, 124, 229, 156, 216, 74, 65, 50, 216, 204, 159, 37, 195, 8, 242, 224, 102, 75, 212, 204, 130, 86, 237, 114, 50, 94, 22, 186]
export const EXAMPLE = { message: "ATTACK", other: "DEFEND", pad: PAD.slice(0, 6) }
/** Two messages of the same length for the crib-drag lab, locked with the same 16 pad bytes. */
export const REUSE = { m1: "MEET AT THE DOCK", m2: "BRING THE PASSES", pad: PAD.slice(16, 32) }

/** A short key repeated until it covers `n` bytes. */
export const repeat = (key: Bytes, n: number): Bytes => Array.from({ length: n }, (_, i) => key[i % key.length])
/**
 * Weaken the pad: it is only `keyLen` bytes long and repeats over the message, and its bytes come from `alphabet`.
 * Returns how many different messages the ciphertext can still mean, and how many of those are made only of capital letters.
 * Each key byte covers its own positions, so the counts multiply.
 */
export function weaken(cipher: Bytes, keyLen: number, alphabet: number[]) {
  const caps = (x: number) => x >= 65 && x <= 90
  let readable = 1
  for (let i = 0; i < keyLen; i++) {
    const cols = cipher.filter((_, j) => j % keyLen === i)
    readable *= alphabet.filter((k) => cols.every((c) => caps(c ^ k))).length
  }
  return { possible: alphabet.length ** keyLen, readable }
}
/** Key bytes for the weaken lab: any byte, or a fixed lowercase-letter key. */
export const WEAK_ANY = PAD.slice(0, 6)
export const WEAK_LOWER = text("mhqxzd")
export const ANY_BYTE = Array.from({ length: 256 }, (_, i) => i)
export const LOWER = Array.from({ length: 26 }, (_, i) => 97 + i)

/** The capital-letter messages that fit a short repeating key, in key order, up to `limit` of them. */
export function candidates(cipher: Bytes, keyLen: number, alphabet: number[], limit: number): string[] {
  const opts = Array.from({ length: keyLen }, (_, i) => {
    const cols = cipher.filter((_, j) => j % keyLen === i)
    return alphabet.filter((k) => cols.every((c) => (c ^ k) >= 65 && (c ^ k) <= 90))
  })
  const out: string[] = []
  const walk = (i: number, key: number[]) => {
    if (out.length >= limit) return
    if (i === keyLen) { out.push(show(xor(cipher, repeat(key, cipher.length)))); return }
    for (const k of opts[i]) walk(i + 1, [...key, k])
  }
  walk(0, [])
  return out
}
