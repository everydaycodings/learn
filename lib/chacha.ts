// ChaCha20, Poly1305 and ChaCha20-Poly1305, written for readability. Every number in the ChaCha20 lesson comes from here.
// Checked against RFC 8439 (sections 2.1.1, 2.3.2, 2.4.2, 2.6.2, 2.8.2) and the XChaCha draft in lib/__checks__/chacha.check.ts.
export type Bytes = number[]
export type Words = number[] // sixteen 32-bit words, each an unsigned number

export const toHex = (b: Bytes) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
export const fromHex = (s: string): Bytes => (s.replace(/\s+/g, "").match(/../g) ?? []).map((h) => parseInt(h, 16))
export const word = (w: number) => w.toString(16).padStart(8, "0")
export const text = (s: string): Bytes => Array.from(new TextEncoder().encode(s))
export const xorBytes = (a: Bytes, b: Bytes) => a.map((x, i) => x ^ b[i])

// 32-bit arithmetic. JavaScript numbers are 64-bit floats, so `>>> 0` keeps results inside 0 to 2^32 - 1.
export const rotl = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0
export const rotr = (x: number, n: number) => rotl(x, 32 - n)
const add = (a: number, b: number) => (a + b) >>> 0
const sub = (a: number, b: number) => (a - b) >>> 0

export const CONSTANTS = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574] // "expand 32-byte k" as four little-endian words

// Little-endian: the first byte is the least significant.
export const le32 = (b: Bytes, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0
export const wordBytes = (w: number): Bytes => [w & 255, (w >>> 8) & 255, (w >>> 16) & 255, (w >>> 24) & 255]
export const serialize = (s: Words): Bytes => s.flatMap(wordBytes)

export type Qr = [number, number, number, number]

/** The twelve operations of one quarter-round, in order. Each line of the spec is add, xor, rotate. */
export const QR_OPS = [
  { target: "a", text: "a ← a + b" },
  { target: "d", text: "d ← d ⊕ a" },
  { target: "d", text: "d ← d ⋘ 16" },
  { target: "c", text: "c ← c + d" },
  { target: "b", text: "b ← b ⊕ c" },
  { target: "b", text: "b ← b ⋘ 12" },
  { target: "a", text: "a ← a + b" },
  { target: "d", text: "d ← d ⊕ a" },
  { target: "d", text: "d ← d ⋘ 8" },
  { target: "c", text: "c ← c + d" },
  { target: "b", text: "b ← b ⊕ c" },
  { target: "b", text: "b ← b ⋘ 7" },
] as const

/** The values of a, b, c, d before the first operation and after each of the twelve. */
export function quarterRoundSteps(a: number, b: number, c: number, d: number): Qr[] {
  const out: Qr[] = [[a, b, c, d]]
  const push = () => out.push([a, b, c, d])
  a = add(a, b); push()
  d ^= a; d >>>= 0; push()
  d = rotl(d, 16); push()
  c = add(c, d); push()
  b = (b ^ c) >>> 0; push()
  b = rotl(b, 12); push()
  a = add(a, b); push()
  d = (d ^ a) >>> 0; push()
  d = rotl(d, 8); push()
  c = add(c, d); push()
  b = (b ^ c) >>> 0; push()
  b = rotl(b, 7); push()
  return out
}
export const quarterRound = (a: number, b: number, c: number, d: number): Qr => quarterRoundSteps(a, b, c, d)[12]

/** Undo a quarter-round: the same twelve lines, backwards. Possible because add, xor and rotate can all be reversed. */
export function unQuarterRound(a: number, b: number, c: number, d: number): Qr {
  b = rotr(b, 7); b = (b ^ c) >>> 0; c = sub(c, d)
  d = rotr(d, 8); d = (d ^ a) >>> 0; a = sub(a, b)
  b = rotr(b, 12); b = (b ^ c) >>> 0; c = sub(c, d)
  d = rotr(d, 16); d = (d ^ a) >>> 0; a = sub(a, b)
  return [a, b, c, d]
}

export const COLUMNS: Qr[] = [[0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15]]
export const DIAGONALS: Qr[] = [[0, 5, 10, 15], [1, 6, 11, 12], [2, 7, 8, 13], [3, 4, 9, 14]]
/** The four quarter-rounds of round r (1 is a column round, 2 a diagonal round, and so on). */
export const roundQrs = (r: number): Qr[] => (r % 2 === 1 ? COLUMNS : DIAGONALS)

/** Key (32 bytes), block counter and nonce (12 bytes) into the sixteen words of the starting state. */
export function setup(key: Bytes, counter: number, nonce: Bytes): Words {
  const s = [...CONSTANTS]
  for (let i = 0; i < 8; i++) s.push(le32(key, 4 * i))
  s.push(counter >>> 0)
  for (let i = 0; i < 3; i++) s.push(le32(nonce, 4 * i))
  return s
}

export function round(state: Words, r: number): Words {
  const s = state.slice()
  for (const [a, b, c, d] of roundQrs(r)) [s[a], s[b], s[c], s[d]] = quarterRound(s[a], s[b], s[c], s[d])
  return s
}
export function unround(state: Words, r: number): Words {
  const s = state.slice()
  for (const [a, b, c, d] of roundQrs(r)) [s[a], s[b], s[c], s[d]] = unQuarterRound(s[a], s[b], s[c], s[d])
  return s
}

/** The state before the first round (index 0) and after each round, up to `rounds`. */
export function roundStates(start: Words, rounds = 20): Words[] {
  const out = [start]
  for (let r = 1; r <= rounds; r++) out.push(round(out[r - 1], r))
  return out
}

export type Variant = { rounds?: number; finalAdd?: boolean }

/** Words of one block: the rounds, then (unless switched off) the starting state added back in. */
export function blockWords(start: Words, v: Variant = {}): Words {
  const rounds = v.rounds ?? 20
  const end = roundStates(start, rounds)[rounds]
  return v.finalAdd === false ? end : end.map((w, i) => add(w, start[i]))
}
export const block = (key: Bytes, counter: number, nonce: Bytes, v: Variant = {}): Bytes => serialize(blockWords(setup(key, counter, nonce), v))

/** XOR a message with the keystream. The same call encrypts and decrypts. */
export function encrypt(key: Bytes, counter: number, nonce: Bytes, data: Bytes, v: Variant = {}): Bytes {
  const out: Bytes = []
  for (let i = 0; i < data.length; i += 64) {
    const ks = block(key, counter + i / 64, nonce, v)
    data.slice(i, i + 64).forEach((x, j) => out.push(x ^ ks[j]))
  }
  return out
}

const popcount = (x: number) => { let n = 0; for (; x; x &= x - 1) n++; return n }
/** Bits that differ between two lists of words. */
export const bitsDiffer = (a: Words, b: Words) => a.reduce((n, w, i) => n + popcount((w ^ b[i]) >>> 0), 0)
export const flipBit = (s: Words, word: number, bit: number): Words => s.map((w, i) => (i === word ? (w ^ (1 << bit)) >>> 0 : w))

/** Flip one bit of the starting state and report how many bits differ in each word, after each round (index 0 is before round 1). */
export function spread(start: Words, word: number, bit: number, rounds = 20): number[][] {
  const a = roundStates(start, rounds), b = roundStates(flipBit(start, word, bit), rounds)
  return a.map((s, r) => s.map((w, i) => popcount((w ^ b[r][i]) >>> 0)))
}

/** Flip each of the 128 bits of counter and nonce in turn: output bits that change (of 512), for a variant. */
export function avalanche(key: Bytes, counter: number, nonce: Bytes, v: Variant = {}) {
  const start = setup(key, counter, nonce)
  const base = blockWords(start, v)
  const counts: number[] = []
  for (let w = 12; w < 16; w++) for (let bit = 0; bit < 32; bit++) counts.push(bitsDiffer(base, blockWords(flipBit(start, w, bit), v)))
  return { avg: counts.reduce((a, b) => a + b, 0) / counts.length, min: Math.min(...counts), max: Math.max(...counts) }
}

/** What an attacker who knows one keystream block (plaintext known) can do when the final addition is missing: run the rounds backwards and read the key. */
export function recoverKey(keystream: Bytes, rounds = 20): Bytes {
  let s: Words = Array.from({ length: 16 }, (_, i) => le32(keystream, 4 * i))
  for (let r = rounds; r >= 1; r--) s = unround(s, r)
  return serialize(s.slice(4, 12))
}

// Poly1305: arithmetic modulo 2^130 - 5 on a 16-byte tag.
const P = (1n << 130n) - 5n
const leBig = (b: Bytes) => b.reduceRight((n, x) => (n << 8n) | BigInt(x), 0n)
const bigLe = (n: bigint, len: number): Bytes => Array.from({ length: len }, (_, i) => Number((n >> BigInt(8 * i)) & 255n))

export function poly1305(key: Bytes, msg: Bytes): Bytes {
  const r = leBig(key.slice(0, 16)) & 0x0ffffffc0ffffffc0ffffffc0fffffffn
  const s = leBig(key.slice(16, 32))
  let acc = 0n
  for (let i = 0; i < msg.length; i += 16) {
    const chunk = msg.slice(i, i + 16)
    acc = ((acc + leBig([...chunk, 1])) * r) % P
  }
  return bigLe((acc + s) & ((1n << 128n) - 1n), 16)
}

const pad16 = (n: number): Bytes => new Array((16 - (n % 16)) % 16).fill(0)
const lenBytes = (n: number) => bigLe(BigInt(n), 8)
/** The bytes Poly1305 signs: associated data, padding, ciphertext, padding, and both lengths. */
export const macData = (aad: Bytes, ct: Bytes): Bytes => [...aad, ...pad16(aad.length), ...ct, ...pad16(ct.length), ...lenBytes(aad.length), ...lenBytes(ct.length)]

/** The one-time Poly1305 key is the first 32 bytes of block 0. */
export const polyKey = (key: Bytes, nonce: Bytes): Bytes => block(key, 0, nonce).slice(0, 32)

export function seal(key: Bytes, nonce: Bytes, aad: Bytes, plaintext: Bytes): { ciphertext: Bytes; tag: Bytes } {
  const ciphertext = encrypt(key, 1, nonce, plaintext)
  return { ciphertext, tag: poly1305(polyKey(key, nonce), macData(aad, ciphertext)) }
}
/** Returns the plaintext, or null if the tag does not match. */
export function open(key: Bytes, nonce: Bytes, aad: Bytes, ciphertext: Bytes, tag: Bytes): Bytes | null {
  const want = poly1305(polyKey(key, nonce), macData(aad, ciphertext))
  let diff = 0
  want.forEach((x, i) => { diff |= x ^ (tag[i] ?? 0) })
  return diff === 0 && tag.length === 16 ? encrypt(key, 1, nonce, ciphertext) : null
}

/** HChaCha20: twenty rounds on key and a 16-byte nonce, no final addition, keep the first and last row. */
export function hchacha20(key: Bytes, nonce16: Bytes): Bytes {
  const s: Words = [...CONSTANTS]
  for (let i = 0; i < 8; i++) s.push(le32(key, 4 * i))
  for (let i = 0; i < 4; i++) s.push(le32(nonce16, 4 * i))
  const end = roundStates(s, 20)[20]
  return serialize([...end.slice(0, 4), ...end.slice(12, 16)])
}
/** XChaCha20: a 24-byte nonce. The first 16 bytes make a fresh key, the last 8 go behind four zero bytes. */
export function xchachaNonce(key: Bytes, nonce24: Bytes): { subkey: Bytes; nonce: Bytes } {
  return { subkey: hchacha20(key, nonce24.slice(0, 16)), nonce: [0, 0, 0, 0, ...nonce24.slice(16, 24)] }
}
export function xchachaSeal(key: Bytes, nonce24: Bytes, aad: Bytes, plaintext: Bytes) {
  const { subkey, nonce } = xchachaNonce(key, nonce24)
  return seal(subkey, nonce, aad, plaintext)
}

/** The running example from RFC 8439. */
export const RFC = {
  key: Array.from({ length: 32 }, (_, i) => i),
  nonce: fromHex("000000090000004a00000000"), // section 2.3.2 (block)
  encNonce: fromHex("000000000000004a00000000"), // section 2.4.2 (encryption)
  aeadKey: Array.from({ length: 32 }, (_, i) => 0x80 + i),
  aeadNonce: fromHex("070000004041424344454647"),
  aad: fromHex("50515253c0c1c2c3c4c5c6c7"),
  sunscreen: text("Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it."),
  qr: [0x11111111, 0x01020304, 0x9b8d6f43, 0x01234567] as Qr,
}
