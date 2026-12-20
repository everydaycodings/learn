// Toy learning with errors (LWE), from scratch. Not secure: it shows the shape of ML-KEM and nothing more.

// @step params
const Q = 97, N = 4, M = 8 // @note The clock has 97 positions. The secret has 4 numbers and the public key has 8 equations.
const secret = [3, 1, 4, 2] // @note The one thing Alice keeps to herself.
const BASE_ERROR = [1, -1, 0, 1, -1, 1, 0, -1] // @note A fixed pattern of small errors, so every language prints the same numbers. Real code draws them at random.
const mod = (a: number) => ((a % Q) + Q) % Q // @note JavaScript keeps the minus sign on negatives, so fold them back onto the clock.
const dot = (a: number[], s: number[]) => mod(a.reduce((t, x, i) => t + x * s[i], 0))

let state = 1
const rnd = () => (state = (state * 75 + 74) % 65537) // @note A tiny fixed generator, only to get the same "random" numbers everywhere. Never use one like it for secrets.

const A = Array.from({ length: M }, () => Array.from({ length: N }, () => rnd() % Q)) // @note The public matrix: 8 rows, 4 numbers each, anyone may see it.
const masks = Array.from({ length: 8 }, () => rnd() % 256) // @note Eight "which rows to add" choices, used later to hide eight bits.
// @end

// @step keygen
const makeB = (noise: number) => A.map((row, i) => mod(dot(row, secret) + BASE_ERROR[i] * noise)) // @note b = A·s + e. One small error per row is what turns easy equations into a hard puzzle.
// @end

// @step encrypt
function encrypt(b: number[], bit: number, mask: number) {
  const rows = A.map((_, i) => i).filter((i) => (mask >> i) & 1) // @note Bit i of the mask says whether row i is used.
  const u = secret.map((_, j) => mod(rows.reduce((t, i) => t + A[i][j], 0))) // @note Add the chosen rows of A: this is the public part of the ciphertext.
  const v = mod(rows.reduce((t, i) => t + b[i], 0) + bit * Math.floor(Q / 2)) // @note Add the same rows of b, then turn half a clock (48) for a 1. A 0 adds nothing.
  return { u, v }
}
// @end

// @step decrypt
function decrypt(u: number[], v: number) {
  const d = mod(v - dot(u, secret)) // @note Taking away u·s cancels the equations and leaves the bit plus the added-up errors.
  const dist = Math.min(d, Q - d) // @note How far d is from 0, going the short way round the clock.
  return { bit: dist > Math.floor(Q / 4) ? 1 : 0, d, dist } // @note Near 0 is a 0. More than a quarter turn away is a 1.
}
// @end

const b = makeB(1)
console.log("secret   :", secret.join(" "))
console.log("public b :", b.join(" "))
const { u, v } = encrypt(b, 1, 0b00101101)
const first = decrypt(u, v)
console.log(`bit 1    : u = ${u.join(" ")}, v = ${v}`)
console.log(`decrypted: ${first.bit} (v - u.s = ${first.d}, distance from 0 is ${first.dist})`)

// @step share
const keyBits = [1, 0, 1, 1, 0, 0, 1, 0] // @note Bob picks 8 secret bits. They become a one-byte key.
const sealed = keyBits.map((bit, k) => encrypt(b, bit, masks[k])) // @note Each bit is hidden with its own subset of rows. These 8 pairs travel to Alice.
const got = sealed.map((c) => decrypt(c.u, c.v).bit) // @note Alice reads the 8 bits back with her secret.
const asByte = (bits: number[]) => bits.reduce((t, x) => t * 2 + x, 0).toString(16).padStart(2, "0")
console.log("key sent :", asByte(keyBits))
console.log("key got  :", asByte(got))
// @end

// @step noise
for (const noise of [1, 9]) {
  const bn = makeB(noise) // @note Same secret, same matrix, bigger errors.
  let wrong = 0
  for (let mask = 0; mask < 256; mask++)
    for (const bit of [0, 1]) {
      const c = encrypt(bn, bit, mask) // @note Try every subset of rows and both bits, count wrong answers.
      if (decrypt(c.u, c.v).bit !== bit) wrong++
    }
  console.log(`noise ${noise}  : ${wrong} of 512 read wrong`) // @note Once the added-up error can pass a quarter turn (24), some subsets break.
}
// @end
