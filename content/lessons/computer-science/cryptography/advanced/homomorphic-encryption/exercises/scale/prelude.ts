// Given to you: powmod(base, exponent, modulus) works out base to the power exponent, remainder modulus, without ever making a huge number.
function powmod(base: number, exponent: number, modulus: number): number {
  let result = 1
  base %= modulus
  while (exponent > 0) {
    if (exponent % 2 === 1) result = (result * base) % modulus
    base = (base * base) % modulus
    exponent = Math.floor(exponent / 2)
  }
  return result
}
