// A toy Diffie-Hellman ratchet step
// Given to you: hkdf(secret, salt, info, length), modPow(base, exp, m), P (the clock, 23), G (the base, 5) and ROOT_INFO.
// Return [my public number, new root key, new chain key]. The shared number goes into HKDF as a one-byte secret, the root key is the salt,
// and 64 bytes come out: the first 32 are the new root key, the last 32 the new chain key.
function dhRatchetStep(rk: number[], theirPub: number, mySecret: number): [number, number[], number[]] {
  const shared = modPow(theirPub, mySecret, P)
  const out = hkdf([shared], rk, ROOT_INFO, 64)
  return [modPow(G, mySecret, P), out.slice(0, 32), out.slice(32)]
}
