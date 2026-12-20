// SHA3-256 from scratch, following FIPS 202. Run: node sha3.ts (Node 24 or newer)
const MASK = (1n << 64n) - 1n // a lane is 64 bits, so lanes are BigInts

// @step constants
const RHO = [ // @note How far rho turns each lane, in bits. Lane (x, y) is at index x + 5y.
   0,  1, 62, 28, 27,
  36, 44,  6, 55, 20,
   3, 10, 43, 25, 39,
  41, 45, 15, 21,  8,
  18,  2, 61, 56, 14,
]
const RC = [ // @note One round constant per round. Iota XORs it into lane 0, so no two rounds are the same.
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808An, 0x8000000080008000n,
  0x000000000000808Bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008An, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000An,
  0x000000008000808Bn, 0x800000000000008Bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800An, 0x800000008000000An,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
]
// @end

// @step rotl
const rotl = (x: bigint, n: number): bigint =>
  ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK // @note Turn a 64-bit lane left by n places. Bits that fall off the left come back on the right.
// @end

// @step theta
function theta(a: bigint[]): bigint[] {
  const c = [0, 1, 2, 3, 4].map((x) => a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20]) // @note The parity of each column: five lanes XORed together.
  const d = c.map((_, x) => c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1)) // @note Each column gets the parity of its left neighbour and its right neighbour turned by one bit.
  return a.map((lane, i) => lane ^ d[i % 5]) // @note XOR that into every lane of the column. This is the main spreading step.
}
// @end

// @step rho_pi
function rhoPi(a: bigint[]): bigint[] {
  const b = new Array<bigint>(25)
  for (let x = 0; x < 5; x++)
    for (let y = 0; y < 5; y++)
      b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(a[x + 5 * y], RHO[x + 5 * y]) // @note Rho turns the lane, pi moves it to a new place: (x, y) goes to (y, 2x + 3y).
  return b
}
// @end

// @step chi
function chi(b: bigint[]): bigint[] {
  return b.map((lane, i) => {
    const row = i - (i % 5), x = i % 5
    return lane ^ (~b[row + ((x + 1) % 5)] & MASK & b[row + ((x + 2) % 5)]) // @note The only step that is not a plain XOR: a lane is changed by an AND of its two right neighbours in the row.
  })
}
// @end

// @step iota
const iota = (a: bigint[], rnd: number): bigint[] =>
  a.map((lane, i) => (i === 0 ? lane ^ RC[rnd] : lane)) // @note A fixed constant into one lane, different every round.
// @end

// @step permute
function keccakF(a: bigint[]): bigint[] {
  for (let rnd = 0; rnd < 24; rnd++) a = iota(chi(rhoPi(theta(a))), rnd) // @note Twenty-four rounds of the same five steps.
  return a
}
// @end

// @step sponge
function pad(msg: number[], rate: number, suffix: number): number[] {
  const q = rate - (msg.length % rate) // @note Bytes left in the last block, at least 1.
  if (q === 1) return [...msg, suffix | 0x80] // @note One byte left: the domain bits and the final 1 bit share it (0x86 for SHA3-256).
  return [...msg, suffix, ...new Array<number>(q - 2).fill(0), 0x80] // @note The domain bits, zeros, then a last 1 bit.
}

function sponge(msg: number[], rate: number, suffix: number, outLen: number): string {
  let a = new Array<bigint>(25).fill(0n) // @note 1600 bits, all zero. Only the first `rate` bytes ever meet the message.
  const p = pad(msg, rate, suffix)
  for (let off = 0; off < p.length; off += rate) {
    for (let i = 0; i < rate; i++) a[i >> 3] ^= BigInt(p[off + i]) << BigInt(8 * (i & 7)) // @note Soak: XOR the block into the first `rate` bytes of the state, lane by lane, least significant byte first.
    a = keccakF(a) // @note Stir the whole state, including the part the message never touched.
  }
  let hex = ""
  for (let i = 0; i < outLen; i++) hex += Number((a[i >> 3] >> BigInt(8 * (i & 7))) & 0xffn).toString(16).padStart(2, "0") // @note Squeeze: read bytes from the same first `rate` bytes. The rest stays hidden. 32 bytes is less than one block, so one squeeze is enough.
  return hex
}
// @end

const text = (s: string) => Array.from(new TextEncoder().encode(s))
const sha3_256 = (msg: number[]) => sponge(msg, 136, 0x06, 32) // @note Rate 136 bytes = 1088 bits, so the capacity is 512 bits. The domain byte 0x06 marks SHA-3.

console.log("abc         :", sha3_256(text("abc")))
console.log("empty       :", sha3_256([]))
console.log("200 letters :", sha3_256(text("a".repeat(200))))
console.log("keccak-256  :", sponge(text("abc"), 136, 0x01, 32))
