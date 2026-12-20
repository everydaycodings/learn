// Diffie–Hellman on a tiny clock. For learning only: a prime this small is cracked in an instant.

// @step power
function modPow(base: number, exp: number, p: number): number {
  let result = 1
  base %= p // @note Work with the remainder from the start so numbers stay small.
  while (exp) {
    if (exp & 1) result = (result * base) % p // @note If this binary digit of the exponent is 1, multiply the answer by the current square.
    base = (base * base) % p // @note Square the base: base, base², base⁴, base⁸ and so on, each time on the clock.
    exp >>= 1 // @note Move to the next binary digit of the exponent.
  }
  return result
}
// @end

// @step publics
const p = 23, g = 5 // @note Public and agreed in advance: the size of the clock and the base. Anyone may know them.
const a = 6 // @note Alice's secret number. It never leaves her machine.
const b = 15 // @note Bob's secret number. It never leaves his.
const A = modPow(g, a, p) // @note Alice sends 5⁶ on the clock of 23, which is 8.
const B = modPow(g, b, p) // @note Bob sends 5¹⁵ on the clock of 23, which is 19.
console.log(`A=${A} B=${B}`)
// @end

// @step shared
const alice = modPow(B, a, p) // @note Alice raises Bob's public value to her own secret.
const bob = modPow(A, b, p) // @note Bob raises Alice's public value to his own secret. (g^b)^a and (g^a)^b are both g^(a·b).
console.log(`alice=${alice} bob=${bob}`)
// @end

// @step eve
function discreteLog(g: number, target: number, p: number): number | null {
  let x = 1
  for (let tries = 1; tries < p; tries++) { // @note Eve knows only p, g and A. She tries every power of g in turn.
    x = (x * g) % p
    if (x === target) return tries // @note The first power that lands on A reveals the secret.
  }
  return null
}

console.log("eve found a =", discreteLog(g, A, p))
// @end
