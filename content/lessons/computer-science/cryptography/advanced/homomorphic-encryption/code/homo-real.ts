import { createHmac, generatePrimeSync, randomBytes, timingSafeEqual } from "node:crypto"

const CHANNEL_KEY = "key shared by the owner and the server"
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? a : gcd(b, a % b))
const bits = (x: bigint) => x.toString(2).length

function powmod(b: bigint, e: bigint, m: bigint): bigint {
  let r = 1n
  b %= m
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m
    b = (b * b) % m
    e >>= 1n
  }
  return r
}

function inverse(a: bigint, m: bigint): bigint {
  let [r0, r1, t0, t1] = [m, a % m, 0n, 1n]
  while (r1) {
    const q = r0 / r1
    ;[r0, r1] = [r1, r0 - q * r1]
    ;[t0, t1] = [t1, t0 - q * t1]
  }
  return ((t0 % m) + m) % m
}

// @step keygen
function keygen() {
  let p: bigint, q: bigint
  do {
    p = generatePrimeSync(1024, { bigint: true }) // @note OpenSSL finds a random 1024-bit prime and checks it. Writing your own prime search is a mistake.
    q = generatePrimeSync(1024, { bigint: true })
  } while (p === q || bits(p * q) !== 2048) // @note 2048 bits: about 112 bits of security, the smallest size current guidance accepts.
  const n = p * q
  if (gcd(n, (p - 1n) * (q - 1n)) !== 1n) throw new Error("bad primes")
  const lam = ((p - 1n) * (q - 1n)) / gcd(p - 1n, q - 1n)
  return { n, lam, mu: inverse(lam, n) }
}
// @end

// @step encrypt
function encrypt(n: bigint, m: bigint): bigint {
  if (m < 0n || m >= n) throw new Error("message must be below n") // @note A number of n or more would wrap round and decrypt as something else.
  let r: bigint
  do {
    r = BigInt("0x" + randomBytes(256).toString("hex")) // @note A fresh random r each time, from the operating system's secure source. Try again until it is below n.
  } while (r === 0n || r >= n || gcd(r, n) !== 1n)
  const n2 = n * n
  return (((1n + m * n) * powmod(r, n, n2)) % n2)
}
// @end

// @step add
const add = (n: bigint, c1: bigint, c2: bigint) => (c1 * c2) % (n * n)
// @end

// @step decrypt
function decrypt(n: bigint, lam: bigint, mu: bigint, c: bigint): bigint {
  if (c <= 0n || c >= n * n || gcd(c, n) !== 1n) throw new Error("not a ciphertext") // @note Zero, or a multiple of p or q, is not a valid ciphertext. Refuse it before doing sums with it.
  return ((((powmod(c, lam, n * n) - 1n) / n) * mu) % n)
}
// @end

// @step tag
const tag = (c: bigint) => createHmac("sha256", CHANNEL_KEY).update(c.toString()).digest() // @note A MAC over the exact ciphertext. It stops changes in transit; it cannot prove the server added honestly.
const accept = (c: bigint, t: Buffer) => timingSafeEqual(tag(c), t) // @note Constant-time comparison of the two tags.
// @end

const { n, lam, mu } = keygen()
console.log(`modulus n: ${bits(n)} bits, ciphertext: at most ${Math.ceil(bits(n * n) / 8)} bytes`)
const a = encrypt(n, 123456n), b = encrypt(n, 654321n)
const s = add(n, a, b)
const t = tag(s)
console.log(`sum decrypts to ${decrypt(n, lam, mu, s)}`)
console.log(`same message twice, same ciphertext: ${encrypt(n, 5n) === encrypt(n, 5n)}`)
const mauled = add(n, s, encrypt(n, 1000n))
console.log(`mauled result without a tag decrypts to ${decrypt(n, lam, mu, mauled)}`)
console.log(`mauled result with a tag: ${accept(mauled, t) ? "accepted" : "refused"}`)
console.log(`untouched result with a tag: ${accept(s, t) ? "accepted" : "refused"}`)
const refused = (f: () => void) => { try { f(); return "no" } catch { return "yes" } }
console.log(`message n + 5 refused: ${refused(() => encrypt(n, n + 5n))}`)
console.log(`ciphertext 0 refused: ${refused(() => decrypt(n, lam, mu, 0n))}`)
