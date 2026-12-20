// Textbook RSA with tiny primes. For learning only: never use it to protect anything.

// @step gcd
function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b] // @note Euclid's idea: gcd(a, b) is the same as gcd(b, a mod b), until nothing is left over.
  return a // @note The last non-zero number is the greatest common divisor.
}
// @end

// @step inverse
function modInverse(a: number, m: number): number | null {
  let [oldR, r] = [a, m] // @note Remainders of Euclid's algorithm, starting from a and m.
  let [oldX, x] = [1, 0] // @note Tracks how many a's each remainder is made of, so we end with a·x ≡ 1 (mod m).
  while (r) {
    const q = Math.floor(oldR / r) // @note How many times r fits into oldR.
    ;[oldR, r] = [r, oldR - q * r]
    ;[oldX, x] = [x, oldX - q * x]
  }
  return oldR === 1 ? ((oldX % m) + m) % m : null // @note Only when gcd(a, m) is 1 does an inverse exist. The extra + m keeps a negative result between 0 and m - 1.
}
// @end

// @step power
function modPow(base: number, exp: number, n: number): number {
  let result = 1
  base %= n // @note Work with the remainder from the start so numbers stay small.
  while (exp) {
    if (exp & 1) result = (result * base) % n // @note If this binary digit of the exponent is 1, multiply the answer by the current square.
    base = (base * base) % n // @note Square the base: base, base², base⁴, base⁸ and so on, each time mod n.
    exp >>= 1 // @note Move to the next binary digit of the exponent.
  }
  return result
}
// @end

// @step keys
const [p, q] = [5, 11] // @note Two secret primes. Real ones have over 300 digits each.
const n = p * q // @note The modulus, 55. It is public.
const phi = (p - 1) * (q - 1) // @note 40. How many numbers below n share no factor with n. Only someone who knows p and q can work this out.
let e = 3 // @note The public exponent: the smallest odd number that shares no factor with phi.
while (gcd(e, phi) !== 1) e += 2
const d = modInverse(e, phi)! // @note The private exponent: e·d leaves remainder 1 when divided by phi.
console.log(`n=${n} phi=${phi} e=${e} d=${d}`)
// @end

// @step encrypt
const word = "HELLO"
const numbers = [...word].map((c) => c.charCodeAt(0) - 64) // @note A=1 up to Z=26. Every number must be smaller than n.
const cipher = numbers.map((m) => modPow(m, e, n)) // @note The whole lock: raise each number to e, mod n. Only the public key is used.
console.log("cipher:", cipher.join(" "))
// @end

// @step decrypt
const plain = cipher.map((c) => String.fromCharCode(modPow(c, d, n) + 64)).join("") // @note The same move with d. Only the owner of d can do it.
console.log("plain:", plain)
// @end
