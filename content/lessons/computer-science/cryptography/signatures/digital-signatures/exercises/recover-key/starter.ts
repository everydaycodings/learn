// Two ECDSA signatures (r, s1) and (r, s2) of hashes z1 and z2 used the same nonce. Return the private key d, on the clock of 19.
// inverse(a) is given and accepts any whole number, and mod(a, m) keeps results on the clock.
function recoverKey(r: number, z1: number, s1: number, z2: number, s2: number): number {
  // 1. the nonce: k = (z1 - z2) / (s1 - s2)
  // 2. the key: d = (s1 * k - z1) / r
  return 0
}
