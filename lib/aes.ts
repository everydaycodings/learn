// AES-128 (FIPS-197), written for teaching: every intermediate state is exposed.
// State layout follows FIPS-197: byte i of the block sits at row i % 4, column floor(i / 4).

export type Bytes = number[] // always 16 bytes for a block or a round key
export type Op = "input" | "key-expansion" | "add-round-key" | "sub-bytes" | "shift-rows" | "mix-columns" | "output"
export type TraceStep = {
  op: Op
  round: number // 0 = initial AddRoundKey, 1..10 = rounds
  state: Bytes // state after this operation
  before: Bytes // state before this operation
  roundKey?: Bytes // the key mixed in (add-round-key, key-expansion)
}

export const SBOX: number[] = (() => {
  // Build from the definition (inverse in GF(2^8) then affine map) rather than pasting a table.
  const box = new Array<number>(256)
  let p = 1, q = 1
  do {
    p = p ^ ((p << 1) & 0xff) ^ (p & 0x80 ? 0x1b : 0) // p *= 3
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff // q /= 3
    if (q & 0x80) q ^= 0x09
    const x = q ^ rotl8(q, 1) ^ rotl8(q, 2) ^ rotl8(q, 3) ^ rotl8(q, 4)
    box[p] = x ^ 0x63
  } while (p !== 1)
  box[0] = 0x63
  return box
})()

function rotl8(x: number, s: number) {
  return ((x << s) | (x >> (8 - s))) & 0xff
}

/** Multiply by x (i.e. 2) in GF(2^8) with the AES polynomial x^8 + x^4 + x^3 + x + 1. */
export const xtime = (b: number) => ((b << 1) ^ (b & 0x80 ? 0x1b : 0)) & 0xff

export const subBytes = (s: Bytes) => s.map((b) => SBOX[b])

/** Row r rotates left by r. Returns the new state; SHIFT_FROM[i] is the old index that lands at i. */
export const SHIFT_FROM = Array.from({ length: 16 }, (_, i) => {
  const r = i % 4, c = Math.floor(i / 4)
  return r + 4 * ((c + r) % 4)
})
export const shiftRows = (s: Bytes) => SHIFT_FROM.map((from) => s[from])

export const mixColumns = (s: Bytes) => {
  const out = s.slice()
  for (let c = 0; c < 4; c++) {
    const [a0, a1, a2, a3] = s.slice(4 * c, 4 * c + 4)
    const all = a0 ^ a1 ^ a2 ^ a3
    out[4 * c] = a0 ^ all ^ xtime(a0 ^ a1)
    out[4 * c + 1] = a1 ^ all ^ xtime(a1 ^ a2)
    out[4 * c + 2] = a2 ^ all ^ xtime(a2 ^ a3)
    out[4 * c + 3] = a3 ^ all ^ xtime(a3 ^ a0)
  }
  return out
}

export const addRoundKey = (s: Bytes, k: Bytes) => s.map((b, i) => b ^ k[i])

const RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36]

/** 11 round keys of 16 bytes each. */
export function expandKey(key: Bytes): Bytes[] {
  const w: number[][] = []
  for (let i = 0; i < 4; i++) w.push(key.slice(4 * i, 4 * i + 4))
  for (let i = 4; i < 44; i++) {
    let t = w[i - 1].slice()
    if (i % 4 === 0) {
      t = [t[1], t[2], t[3], t[0]].map((b) => SBOX[b]) // RotWord, SubWord
      t[0] ^= RCON[i / 4 - 1]
    }
    w.push(w[i - 4].map((b, j) => b ^ t[j]))
  }
  return Array.from({ length: 11 }, (_, r) => w.slice(4 * r, 4 * r + 4).flat())
}

/** Every operation of a full AES-128 encryption, in order. */
export function trace(input: Bytes, key: Bytes): TraceStep[] {
  const keys = expandKey(key)
  const steps: TraceStep[] = [{ op: "input", round: 0, before: input, state: input }]
  let s = input
  const push = (op: Op, round: number, next: Bytes, roundKey?: Bytes) => {
    steps.push({ op, round, before: s, state: next, roundKey })
    s = next
  }
  push("key-expansion", 0, s, keys[0])
  push("add-round-key", 0, addRoundKey(s, keys[0]), keys[0])
  for (let r = 1; r <= 10; r++) {
    push("sub-bytes", r, subBytes(s))
    push("shift-rows", r, shiftRows(s))
    if (r < 10) push("mix-columns", r, mixColumns(s))
    push("add-round-key", r, addRoundKey(s, keys[r]), keys[r])
  }
  steps.push({ op: "output", round: 10, before: s, state: s })
  return steps
}

export type Variant = { rounds?: number; skipShiftRows?: boolean; skipMixColumns?: boolean; skipSubBytes?: boolean }

/** AES with parts removed, for the "try to break it" lab. Defaults equal encrypt(). The last round never mixes columns. */
export function encryptVariant(input: Bytes, key: Bytes, opts: Variant = {}): Bytes {
  const keys = expandKey(key)
  const rounds = Math.min(10, Math.max(1, opts.rounds ?? 10))
  let s = addRoundKey(input, keys[0])
  for (let r = 1; r <= rounds; r++) {
    if (!opts.skipSubBytes) s = subBytes(s)
    if (!opts.skipShiftRows) s = shiftRows(s)
    if (r < rounds && !opts.skipMixColumns) s = mixColumns(s)
    s = addRoundKey(s, keys[r])
  }
  return s
}

/** Where the byte at `index` sits after `shifts` ShiftRows operations (it moves only on ShiftRows). */
export function followIndex(index: number, shifts: number) {
  let i = index
  for (let n = 0; n < shifts; n++) i = SHIFT_FROM.indexOf(i)
  return i
}

export const encrypt = (input: Bytes, key: Bytes) => trace(input, key).at(-1)!.state

export const toHex = (b: Bytes) => b.map((x) => x.toString(16).padStart(2, "0")).join("")

/** Accepts 32 hex digits (spaces allowed) or exactly 16 ASCII characters. Returns null otherwise. */
export function parseBlock(text: string): Bytes | null {
  const hex = text.replace(/\s+/g, "")
  if (/^[0-9a-f]{32}$/i.test(hex)) return hex.match(/../g)!.map((h) => parseInt(h, 16))
  if (text.length === 16 && /^[\x20-\x7e]*$/.test(text)) return Array.from(text, (c) => c.charCodeAt(0))
  return null
}

// FIPS-197 Appendix C.1
export const EXAMPLE = {
  plaintext: "00112233445566778899aabbccddeeff",
  key: "000102030405060708090a0b0c0d0e0f",
  ciphertext: "69c4e0d86a7b0430d8cdb78070b4c55a",
}
