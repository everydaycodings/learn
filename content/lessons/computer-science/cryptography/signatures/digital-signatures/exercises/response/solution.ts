// The response of a Schnorr signature: s = k + e × d on a clock of 19.
// k is the secret nonce, e the challenge and d the private key.
function response(k: number, e: number, d: number): number {
  return (k + e * d) % 19
}
