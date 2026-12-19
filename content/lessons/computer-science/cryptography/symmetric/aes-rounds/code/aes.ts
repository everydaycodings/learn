// AES-128 encryption (FIPS-197), written to be read, not to be fast.
// The 16-byte state is column-major: byte i sits at row i % 4, column floor(i / 4).

const SBOX: number[] = [ // @note The S-box: a fixed 256-entry lookup table that swaps every byte for a scrambled one.
  0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
  0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
  0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
  0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
  0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
  0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
  0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
  0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
  0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
  0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
  0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
  0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
  0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
  0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
  0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
  0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16,
]

// @step sub-bytes
function subBytes(state: number[]): number[] {
  return state.map((b) => SBOX[b]) // @note Replace each byte with its S-box entry, one byte at a time.
}
// @end

// @step shift-rows
function shiftRows(state: number[]): number[] {
  const out = new Array<number>(16) // @note Start with an empty block to fill in.
  for (let col = 0; col < 4; col++) { // @note Walk the four columns.
    for (let row = 0; row < 4; row++) { // @note Walk the four rows inside each column.
      out[4 * col + row] = state[4 * ((col + row) % 4) + row] // @note Row r takes its byte from r columns to the right, wrapping around: row 0 stays, row 1 slides by one, and so on.
    }
  }
  return out // @note Hand back the shifted block.
}
// @end

// @step mix-columns
function xtime(b: number): number {
  return ((b << 1) ^ (b & 0x80 ? 0x1b : 0)) & 0xff // @note Multiply by 2 in GF(2⁸): shift left, and if a bit fell off the top, fold it back in with 0x1b.
}

function mixColumns(state: number[]): number[] {
  const out: number[] = [] // @note The mixed block, built one column at a time.
  for (let col = 0; col < 4; col++) { // @note Each column is mixed on its own; columns never touch each other here.
    const [a0, a1, a2, a3] = state.slice(4 * col, 4 * col + 4) // @note Pull the column's four bytes out.
    out.push(xtime(a0) ^ xtime(a1) ^ a1 ^ a2 ^ a3) // @note Row 0: 2·a0 + 3·a1 + a2 + a3. Multiplying by 3 is xtime(x) ^ x, and adding in GF(2⁸) is XOR.
    out.push(a0 ^ xtime(a1) ^ xtime(a2) ^ a2 ^ a3) // @note Row 1: a0 + 2·a1 + 3·a2 + a3.
    out.push(a0 ^ a1 ^ xtime(a2) ^ xtime(a3) ^ a3) // @note Row 2: a0 + a1 + 2·a2 + 3·a3.
    out.push(xtime(a0) ^ a0 ^ a1 ^ a2 ^ xtime(a3)) // @note Row 3: 3·a0 + a1 + a2 + 2·a3.
  }
  return out // @note Hand back the mixed block.
}
// @end

// @step add-round-key
function addRoundKey(state: number[], roundKey: number[]): number[] {
  return state.map((b, i) => b ^ roundKey[i]) // @note XOR each state byte with the matching round-key byte. This is the only step that uses the key.
}
// @end

// @step key-expansion
function keyExpansion(key: number[]): number[][] {
  const words: number[][] = [] // @note The key schedule as 4-byte words.
  for (let i = 0; i < 4; i++) words.push(key.slice(4 * i, 4 * i + 4)) // @note The first four words are the key itself.
  let rcon = 1 // @note A round constant that changes each round so the rounds don't look alike.
  for (let i = 4; i < 44; i++) { // @note Grow the list to 44 words: four for each of the 11 round keys.
    let word = words[i - 1] // @note Start from the previous word.
    if (i % 4 === 0) { // @note Every fourth word gets extra scrambling.
      word = [word[1], word[2], word[3], word[0]] // @note Rotate the word one byte to the left.
      word = word.map((b) => SBOX[b]) // @note Push each byte through the S-box.
      word[0] ^= rcon // @note Mix the round constant into the first byte.
      rcon = xtime(rcon) // @note The next constant is this one times 2 in GF(2⁸).
    }
    words.push(words[i - 4].map((b, j) => b ^ word[j])) // @note The new word is the word four back XORed with the prepared one.
  }
  return Array.from({ length: 11 }, (_, r) => words.slice(4 * r, 4 * r + 4).flat()) // @note Regroup the words into 11 round keys of 16 bytes.
}
// @end

// @step encrypt
function encrypt(block: number[], key: number[]): number[] {
  const roundKeys = keyExpansion(key) // @note Derive all 11 round keys from the key first.
  let state = addRoundKey(block, roundKeys[0]) // @note Round 0: just mix in the first round key.
  for (let r = 1; r < 10; r++) { // @note Rounds 1 to 9 all do the same four steps.
    state = subBytes(state) // @note Substitute every byte.
    state = shiftRows(state) // @note Shuffle bytes along their rows.
    state = mixColumns(state) // @note Blend the bytes within each column.
    state = addRoundKey(state, roundKeys[r]) // @note Mix in this round's key.
  }
  state = subBytes(state) // @note The final round substitutes...
  state = shiftRows(state) // @note ...and shifts, but skips MixColumns.
  return addRoundKey(state, roundKeys[10]) // @note Mix in the last round key. The result is the ciphertext.
}
// @end

const fromHex = (hex: string) => hex.match(/../g)!.map((h) => parseInt(h, 16)) // @note Turn a hex string into a list of byte values.
const plaintext = fromHex("00112233445566778899aabbccddeeff") // @note The FIPS-197 Appendix C.1 plaintext.
const key = fromHex("000102030405060708090a0b0c0d0e0f") // @note The matching 128-bit key.
console.log(encrypt(plaintext, key).map((b) => b.toString(16).padStart(2, "0")).join("")) // @note Encrypt and print as hex. Expect 69c4e0d86a7b0430d8cdb78070b4c55a.
