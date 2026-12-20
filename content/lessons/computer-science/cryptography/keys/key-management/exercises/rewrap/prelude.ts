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

// ---- AES-128-GCM, given to you. gcmSeal(key, nonce, aad, plaintext) returns the locked bytes with the 16-byte tag at the end.
// gcmOpen(key, nonce, aad, lockedWithTag) returns the plaintext, or null when the key, nonce, aad or bytes are not the ones sealed.
function aesBlock(input: number[], key: number[]): number[] {
  const rk = keyExpansion(key)
  let s = addRoundKey(input, rk[0])
  for (let r = 1; r < 10; r++) s = addRoundKey(mixColumns(shiftRows(subBytes(s))), rk[r])
  return addRoundKey(shiftRows(subBytes(s)), rk[10])
}

function gmul(x: number[], y: number[]): number[] {
  let z = new Array<number>(16).fill(0)
  const v = y.slice()
  for (let i = 0; i < 128; i++) {
    if ((x[i >> 3] >> (7 - (i & 7))) & 1) z = z.map((b, j) => b ^ v[j])
    const low = v[15] & 1
    for (let j = 15; j > 0; j--) v[j] = (v[j] >> 1) | ((v[j - 1] & 1) << 7)
    v[0] >>= 1
    if (low) v[0] ^= 0xe1
  }
  return z
}

function ghash(h: number[], aad: number[], ct: number[]): number[] {
  let y = new Array<number>(16).fill(0)
  const feed = (data: number[]) => {
    for (let i = 0; i < data.length; i += 16) {
      const block = data.slice(i, i + 16)
      while (block.length < 16) block.push(0)
      y = gmul(y.map((b, j) => b ^ block[j]), h)
    }
  }
  feed(aad)
  feed(ct)
  feed(lengths(aad.length, ct.length))
  return y
}

function lengths(a: number, c: number): number[] {
  const be = (n: number) => [0, 0, 0, 0, (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
  return [...be(a * 8), ...be(c * 8)]
}

function ctrXor(key: number[], nonce: number[], data: number[]): number[] {
  const out: number[] = []
  for (let i = 0; i < data.length; i += 16) {
    const c = 2 + i / 16
    const pad = aesBlock([...nonce, 0, 0, (c >>> 8) & 255, c & 255], key)
    data.slice(i, i + 16).forEach((b, j) => out.push(b ^ pad[j]))
  }
  return out
}

function gcmTag(key: number[], nonce: number[], aad: number[], ct: number[]): number[] {
  const h = aesBlock(new Array<number>(16).fill(0), key)
  const mask = aesBlock([...nonce, 0, 0, 0, 1], key)
  return ghash(h, aad, ct).map((b, i) => b ^ mask[i])
}

function gcmSeal(key: number[], nonce: number[], aad: number[], plaintext: number[]): number[] {
  const ct = ctrXor(key, nonce, plaintext)
  return [...ct, ...gcmTag(key, nonce, aad, ct)]
}

function gcmOpen(key: number[], nonce: number[], aad: number[], locked: number[]): number[] | null {
  if (locked.length < 16) return null
  const ct = locked.slice(0, -16)
  const want = gcmTag(key, nonce, aad, ct)
  const got = locked.slice(-16)
  let diff = 0
  want.forEach((b, i) => (diff |= b ^ got[i]))
  return diff === 0 ? ctrXor(key, nonce, ct) : null
}

function wrapAad(keyId: number, context: string): number[] {
  return [keyId, ...new TextEncoder().encode(context)]
}

function parseRecord(record: number[]): (number | number[])[] | null {
  if (record.length < 73) return null
  return [record[0], record.slice(1, 45), record.slice(45, 57), record.slice(57, -16), record.slice(-16)]
}
