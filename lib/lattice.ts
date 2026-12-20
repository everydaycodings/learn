// Toy learning with errors (LWE) over one small clock, q = 97. Every number in the lattice lesson comes from here.
// Fixed "random" values (a tiny generator and fixed error pattern) so that every language prints the same.
// Not secure: the secret has 4 numbers, so a computer tries every one in a blink. It shows the shape of ML-KEM, nothing more.

export const Q = 97 // the clock has 97 positions, 0 to 96
export const N = 4 // numbers in the secret
export const M = 8 // equations in the public key
export const SECRET = [3, 1, 4, 2]
export const BASE_ERROR = [1, -1, 0, 1, -1, 1, 0, -1] // each error is NOISE times one of these
export const HALF = (Q - 1) / 2 // 48: where a hidden 1 sits on the clock
export const BUDGET = Math.floor(Q / 4) // 24: a total error up to this still reads right

export const mod = (a: number, q = Q) => ((a % q) + q) % q

/** Tiny generator (multiplier 75, increment 74, modulus 65537): same numbers in every language, products stay small. */
export function generator(seed = 1) {
  let x = seed
  return () => (x = (x * 75 + 74) % 65537)
}

/** The public matrix (M rows of N numbers) and the eight subset masks used by the key-sharing example. */
export function publicMatrix() {
  const next = generator()
  const A = Array.from({ length: M }, () => Array.from({ length: N }, () => next() % Q))
  const masks = Array.from({ length: 8 }, () => next() % 256)
  return { A, masks }
}

export const dot = (a: number[], s: number[], q = Q) => mod(a.reduce((t, x, i) => t + x * s[i], 0), q)

export const errors = (noise: number) => BASE_ERROR.map((e) => e * noise)

/** b = A·s + e, one number per row. */
export const makeB = (A: number[][], s: number[], e: number[], q = Q) => A.map((row, i) => mod(dot(row, s, q) + e[i], q))

/** Which rows a mask picks: bit i of the mask is row i. */
export const pick = (mask: number, rows = M) => Array.from({ length: rows }, (_, i) => (mask >> i) & 1)

/** Encrypt one bit: add up the chosen rows of A (u) and of b (v), then push v half a turn if the bit is 1. */
export function encrypt(A: number[][], b: number[], bit: number, mask: number, q = Q) {
  const rows = pick(mask, A.length)
  const u = A[0].map((_, j) => mod(A.reduce((t, row, i) => t + rows[i] * row[j], 0), q))
  const v = mod(b.reduce((t, x, i) => t + rows[i] * x, 0) + bit * Math.floor(q / 2), q)
  return { u, v }
}

/** Decrypt: take away u·s, look how far what is left sits from 0 on the clock. Near 0 is a 0, farther than a quarter turn is a 1. */
export function decrypt(u: number[], v: number[] | number, s: number[], q = Q) {
  const d = mod((v as number) - dot(u, s, q), q)
  const dist = Math.min(d, q - d)
  return { d, dist, bit: dist > Math.floor(q / 4) ? 1 : 0 }
}

/** Total error that landed on a ciphertext: the chosen errors added up (it is what decrypt sees, as a signed number). */
export const totalError = (e: number[], mask: number) => pick(mask, e.length).reduce((t, r, i) => t + r * e[i], 0)

/** Out of all 256 subsets and both bits, how many decrypt to the wrong bit at this noise size. */
export function wrongCount(noise: number) {
  const { A } = publicMatrix()
  const b = makeB(A, SECRET, errors(noise))
  let wrong = 0
  for (let mask = 0; mask < 1 << M; mask++)
    for (const bit of [0, 1]) {
      const { u, v } = encrypt(A, b, bit, mask)
      if (decrypt(u, v, SECRET).bit !== bit) wrong++
    }
  return wrong
}

/** Solve n equations in n unknowns on the clock, by elimination. Returns null when no single answer exists. */
export function solve(rows: number[][], rhs: number[], q = Q): number[] | null {
  const n = rows[0].length
  const m = rows.slice(0, n).map((r, i) => [...r, rhs[i]])
  const inv = (a: number) => { for (let x = 1; x < q; x++) if ((a * x) % q === 1) return x; return 0 }
  for (let c = 0; c < n; c++) {
    const p = m.findIndex((r, i) => i >= c && r[c] % q !== 0)
    if (p < 0) return null
    ;[m[c], m[p]] = [m[p], m[c]]
    const k = inv(m[c][c])
    m[c] = m[c].map((x) => (x * k) % q)
    for (let r = 0; r < n; r++) if (r !== c && m[r][c]) { const f = m[r][c]; m[r] = m[r].map((x, j) => mod(x - f * m[c][j], q)) }
  }
  return m.map((r) => r[n])
}

/** How far each equation is from holding with this guess of the secret (a signed number, -48 to 48). */
export const residuals = (A: number[][], b: number[], s: number[], q = Q) => A.map((row, i) => { const r = mod(b[i] - dot(row, s, q), q); return r > q / 2 ? r - q : r })

/** The key-sharing example: eight bits hidden one by one with eight different subsets. */
export const KEY_BITS = [1, 0, 1, 1, 0, 0, 1, 0] // 0xb2
export function share(noise = 1) {
  const { A, masks } = publicMatrix()
  const b = makeB(A, SECRET, errors(noise))
  const sealed = KEY_BITS.map((bit, k) => encrypt(A, b, bit, masks[k]))
  const got = sealed.map(({ u, v }) => decrypt(u, v, SECRET).bit)
  return { A, b, masks, sealed, got }
}
export const bitsToByte = (bits: number[]) => bits.reduce((t, x) => t * 2 + x, 0)
export const hex2 = (n: number) => n.toString(16).padStart(2, "0")

/** The lines every listing prints. */
export function expectedOutput() {
  const { A, masks } = publicMatrix()
  const b = makeB(A, SECRET, errors(1))
  const { u, v } = encrypt(A, b, 1, 0b00101101) // rows 0, 2, 3, 5
  const d = decrypt(u, v, SECRET)
  const sh = share()
  const lines = [
    `secret   : ${SECRET.join(" ")}`,
    `public b : ${b.join(" ")}`,
    `bit 1    : u = ${u.join(" ")}, v = ${v}`,
    `decrypted: ${d.bit} (v - u.s = ${d.d}, distance from 0 is ${d.dist})`,
    `key sent : ${hex2(bitsToByte(KEY_BITS))}`,
    `key got  : ${hex2(bitsToByte(sh.got))}`,
  ]
  for (const noise of [1, 9]) lines.push(`noise ${noise}  : ${wrongCount(noise)} of 512 read wrong`)
  void masks
  return lines
}

/** The three ML-KEM parameter sets (FIPS 203, Table 2). Sizes follow from them; the check compares with Table 3. */
export const ML_KEM = [
  { name: "ML-KEM-512", k: 2, du: 10, dv: 4, category: 1 },
  { name: "ML-KEM-768", k: 3, du: 10, dv: 4, category: 3 },
  { name: "ML-KEM-1024", k: 4, du: 11, dv: 5, category: 5 },
].map((p) => ({ ...p, ek: 384 * p.k + 32, dk: 768 * p.k + 96, ct: 32 * (p.du * p.k + p.dv), secret: 32, numbers: 256 * p.k }))
export const ML_KEM_Q = 3329
/** X25519MLKEM768 key shares (RFC 10024): ML-KEM-768 part plus the 32-byte X25519 part. */
export const HYBRID = { client: 1184 + 32, server: 1088 + 32 }
/** Ways to guess the toy secret: 97 choices for each of 4 numbers. */
export const GUESSES = Q ** N
