// Return true when (t, c, s) is an accepted proof for the public key y.
function verifyProof(y: number, t: number, c: number, s: number): boolean {
  if (!(c >= 0 && c < Q && s >= 0 && s < Q)) return false
  if (!(t >= 1 && t < P && modpow(t, Q, P) === 1 && y !== 1)) return false
  return modpow(G, s, P) === (t * modpow(y, c, P)) % P
}
