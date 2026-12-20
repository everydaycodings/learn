// ECDSA signing, the second number: s = k⁻¹ × (z + r × d) on a clock of 19.
// z is the hash of the message as a number, r is the x of k·G, k the nonce and d the private key. inverse(a) is given.
function ecdsaS(z: number, r: number, k: number, d: number): number {
  return (inverse(k) * (z + r * d)) % N
}
