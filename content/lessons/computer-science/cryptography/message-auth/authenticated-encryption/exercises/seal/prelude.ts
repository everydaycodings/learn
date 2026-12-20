const SBOX: number[] = [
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

function xtime(b: number): number {
  return ((b << 1) ^ (b & 0x80 ? 0x1b : 0)) & 0xff
}

function subBytes(state: number[]): number[] {
  return state.map((b) => SBOX[b])
}

function shiftRows(state: number[]): number[] {
  const out = new Array<number>(16)
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[4 * col + row] = state[4 * ((col + row) % 4) + row]
    }
  }
  return out
}

function mixColumn(col: number[]): number[] {
  const [a0, a1, a2, a3] = col
  return [
    xtime(a0) ^ xtime(a1) ^ a1 ^ a2 ^ a3,
    a0 ^ xtime(a1) ^ xtime(a2) ^ a2 ^ a3,
    a0 ^ a1 ^ xtime(a2) ^ xtime(a3) ^ a3,
    xtime(a0) ^ a0 ^ a1 ^ a2 ^ xtime(a3),
  ]
}

function mixColumns(state: number[]): number[] {
  return [0, 4, 8, 12].flatMap((i) => mixColumn(state.slice(i, i + 4)))
}

function addRoundKey(state: number[], roundKey: number[]): number[] {
  return state.map((b, i) => b ^ roundKey[i])
}

function keyExpansion(key: number[]): number[][] {
  const words: number[][] = []
  for (let i = 0; i < 4; i++) words.push(key.slice(4 * i, 4 * i + 4))
  let rcon = 1
  for (let i = 4; i < 44; i++) {
    let word = words[i - 1]
    if (i % 4 === 0) {
      word = [word[1], word[2], word[3], word[0]]
      word = word.map((b) => SBOX[b])
      word[0] ^= rcon
      rcon = xtime(rcon)
    }
    words.push(words[i - 4].map((b, j) => b ^ word[j]))
  }
  return Array.from({ length: 11 }, (_, r) => words.slice(4 * r, 4 * r + 4).flat())
}

function encrypt(block: number[], key: number[]): number[] {
  const roundKeys = keyExpansion(key)
  let state = addRoundKey(block, roundKeys[0]) // round 0
  for (let r = 1; r < 10; r++) {
    state = subBytes(state)
    state = shiftRows(state)
    state = mixColumns(state)
    state = addRoundKey(state, roundKeys[r])
  }
  state = subBytes(state)
  state = shiftRows(state)
  return addRoundKey(state, roundKeys[10])
}

function sha256(msg: number[]): number[] {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]
  const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
  const bytes = [...msg, 0x80]
  while (bytes.length % 64 !== 56) bytes.push(0)
  const bits = msg.length * 8
  for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bits / 2 ** (8 * i)) & 255)
  for (let o = 0; o < bytes.length; o += 64) {
    const w: number[] = []
    for (let t = 0; t < 16; t++) w.push(((bytes[o + 4 * t] << 24) | (bytes[o + 4 * t + 1] << 16) | (bytes[o + 4 * t + 2] << 8) | bytes[o + 4 * t + 3]) >>> 0)
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3)
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10)
      w.push((w[t - 16] + s0 + w[t - 7] + s1) >>> 0)
    }
    let [a, b, c, d, e, f, g, hh] = h
    for (let t = 0; t < 64; t++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) >>> 0
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0
    }
    ;[a, b, c, d, e, f, g, hh].forEach((v, i) => (h[i] = (h[i] + v) >>> 0))
  }
  return h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
}

const ENC_KEY = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
const MAC_KEY = Array.from("mac-key-4f9a2c").map((c) => c.charCodeAt(0))

// AES-128 in counter mode: XOR the data with encrypted counter blocks (nonce, then a 4-byte counter that starts at 1).
function ctr(data: number[], nonce: number[]): number[] {
  const out: number[] = []
  for (let i = 0; i < data.length; i += 16) {
    const n = i / 16 + 1
    const stream = encrypt([...nonce, 0, 0, (n >> 8) & 255, n & 255], ENC_KEY)
    data.slice(i, i + 16).forEach((b, j) => out.push(b ^ stream[j]))
  }
  return out
}

// HMAC-SHA-256 with the lesson's MAC key.
function macOf(msg: number[]): number[] {
  const block = MAC_KEY.concat(new Array(64 - MAC_KEY.length).fill(0))
  const inner = sha256([...block.map((x) => x ^ 0x36), ...msg])
  return sha256([...block.map((x) => x ^ 0x5c), ...inner])
}

// Compares two lists of bytes in the same time wherever they differ.
function sameBytes(a: number[], b: number[]): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a[i] ^ b[i]
  return diff === 0
}

// A number as 8 bytes, most significant first.
function be64(n: number): number[] {
  return Array.from({ length: 8 }, (_, i) => Math.floor(n / 2 ** (8 * (7 - i))) & 255)
}

// The bytes the tag covers: header, nonce, ciphertext, then both lengths.
function macInput(header: number[], nonce: number[], ct: number[]): number[] {
  return [...header, ...nonce, ...ct, ...be64(header.length), ...be64(ct.length)]
}
