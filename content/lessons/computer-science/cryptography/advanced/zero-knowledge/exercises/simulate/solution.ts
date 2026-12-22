// Return the commitment t that makes (t, c, s) pass the check, without knowing the secret.
function simulate(y: number, c: number, s: number): number {
  return (modpow(G, s, P) * modpow(y, (Q - c) % Q, P)) % P
}
