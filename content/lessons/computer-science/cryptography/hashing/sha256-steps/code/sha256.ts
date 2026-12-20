// SHA-256 from scratch, following FIPS 180-4. Run with Node 24: node sha256.ts

// @step constants
const H0 = [ // @note The eight start values: the first 32 bits of the square roots of the first 8 primes.
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]
const K = [ // @note The 64 round constants: the first 32 bits of the cube roots of the first 64 primes. Nothing hidden up the sleeve.
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]
// @end

const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0 // @note Rotate right inside 32 bits. >>> 0 turns the signed result back into an unsigned one.

// @step pad
function pad(msg: number[]): number[] {
  const zeros = (55 - msg.length) & 63 // @note Zero bytes so that message + 0x80 + zeros + 8 length bytes is a multiple of 64.
  const bits = msg.length * 8 // @note The length in BITS.
  const length = [0, 0, 0, 0, bits >>> 24, bits >>> 16, bits >>> 8, bits].map((x) => x & 255) // @note As 8 bytes, biggest first. Messages here are far below 4 billion bits.
  return [...msg, 0x80, ...new Array<number>(zeros).fill(0), ...length] // @note A single 1 bit (0x80), then zeros, then the length.
}
// @end

// @step schedule
function schedule(block: number[]): number[] {
  const w: number[] = []
  for (let i = 0; i < 16; i++) w.push(((block[4 * i] << 24) | (block[4 * i + 1] << 16) | (block[4 * i + 2] << 8) | block[4 * i + 3]) >>> 0) // @note The 64 bytes become 16 words of 32 bits, biggest byte first.
  for (let t = 16; t < 64; t++) {
    const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3) // @note Small sigma 0: two rotations and one shift, XORed.
    const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10) // @note Small sigma 1, on the word two places back.
    w.push((w[t - 16] + s0 + w[t - 7] + s1) >>> 0) // @note Each new word mixes four earlier ones. Add, then keep 32 bits.
  }
  return w
}
// @end

// @step rounds
function compress(h: number[], block: number[]): number[] {
  const w = schedule(block)
  let [a, b, c, d, e, f, g, hh] = h // @note The eight working variables start as the running value.
  for (let t = 0; t < 64; t++) {
    const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25) // @note Big sigma 1: three rotations of e, XORed.
    const ch = (e & f) ^ (~e & g) // @note Choose: wherever a bit of e is 1 take f, wherever it is 0 take g.
    const t1 = (hh + s1 + ch + K[t] + w[t]) >>> 0 // @note T1 adds h, the sigma, the choice, the round constant and the schedule word.
    const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22) // @note Big sigma 0: three rotations of a.
    const maj = (a & b) ^ (a & c) ^ (b & c) // @note Majority: each bit is whatever at least two of a, b, c agree on.
    const t2 = (s0 + maj) >>> 0
    ;[hh, g, f, e, d, c, b, a] = [g, f, e, (d + t1) >>> 0, c, b, a, (t1 + t2) >>> 0] // @note Everything slides one place right. Only a and e get new values.
  }
  return h.map((x, i) => (x + [a, b, c, d, e, f, g, hh][i]) >>> 0) // @note Add the result back onto the running value. This is what makes it one-way.
}
// @end

// @step digest
function sha256(msg: number[]): string {
  let h = H0 // @note The running value starts at the fixed start values.
  const padded = pad(msg)
  for (let i = 0; i < padded.length; i += 64) h = compress(h, padded.slice(i, i + 64)) // @note One block at a time. The result of one block is the start of the next.
  return h.map((x) => x.toString(16).padStart(8, "0")).join("") // @note Eight words become 32 bytes, shown as 64 hex digits.
}
// @end

const text = (s: string) => Array.from(Buffer.from(s))
console.log("abc :", sha256(text("abc")))
console.log("448 :", sha256(text("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")))
