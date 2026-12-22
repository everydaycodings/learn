// Return the secret x, given two responses made with the same r and different challenges.
function recoverSecret(c1: number, s1: number, c2: number, s2: number): number {
  const top = (((s1 - s2) % Q) + Q) % Q
  const bottom = (((c1 - c2) % Q) + Q) % Q
  return (top * modpow(bottom, Q - 2, Q)) % Q
}
