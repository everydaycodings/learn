const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? a : gcd(b, a % b))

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

// @step keygen
function keygen(p: bigint, q: bigint) {
  const n = p * q
  const lam = ((p - 1n) * (q - 1n)) / gcd(p - 1n, q - 1n) // @note The least common multiple of p-1 and q-1. This is the secret.
  let mu = 1n
  while ((lam * mu) % n !== 1n) mu++ // @note The inverse of lambda mod n, found by trying every number. Fine for n = 35 only.
  return { n, lam, mu }
}
// @end

// @step encrypt
function encrypt(n: bigint, m: bigint, r: bigint): bigint {
  if (gcd(r, n) !== 1n) throw new Error("r shares a factor with n") // @note A random number with a factor of n would leak that factor.
  const n2 = n * n
  return (((1n + m * n) * powmod(r, n, n2)) % n2) // @note (1 + m n) hides m in the "n" part; r to the n hides it behind noise that only the key owner can remove.
}
// @end

// @step add
function add(n: bigint, c1: bigint, c2: bigint): bigint {
  return (c1 * c2) % (n * n) // @note Multiplying two ciphertexts adds the two numbers inside them. The server needs no key for this.
}
// @end

// @step scale
function scale(n: bigint, c: bigint, k: bigint): bigint {
  return powmod(c, k, n * n) // @note Adding a number to itself k times is multiplying by k, so a ciphertext to the power k holds k times the number.
}
// @end

// @step decrypt
function decrypt(n: bigint, lam: bigint, mu: bigint, c: bigint): bigint {
  const x = powmod(c, lam, n * n) // @note Raising to lambda removes r^n and leaves 1 + (m * lambda) * n.
  return ((((x - 1n) / n) * mu) % n) // @note L(x) = (x - 1) / n gives m * lambda. Multiplying by mu gives m.
}
// @end

const { n, lam, mu } = keygen(5n, 7n)
console.log(`n = ${n}, n squared = ${n * n}, lambda = ${lam}, mu = ${mu}`)
const c1 = encrypt(n, 12n, 4n)
const c2 = encrypt(n, 9n, 3n)
console.log(`Enc(12, r=4) = ${c1}`)
console.log(`Enc(9, r=3) = ${c2}`)
console.log(`Enc(12, r=6) = ${encrypt(n, 12n, 6n)}`)
const s = add(n, c1, c2)
console.log(`sum ciphertext = ${s}`)
console.log(`decrypted sum = ${decrypt(n, lam, mu, s)}`)
const d = scale(n, c1, 2n)
console.log(`twice Enc(12) = ${d}, decrypts to ${decrypt(n, lam, mu, d)}`)
try {
  encrypt(n, 12n, 5n)
} catch (e) {
  console.log(`r = 5 refused: ${(e as Error).message}`)
}
