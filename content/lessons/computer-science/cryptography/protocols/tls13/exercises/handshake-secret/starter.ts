// The Handshake Secret of a handshake with no pre-shared key: Extract(Derive-Secret(Early Secret, "derived", nothing), shared secret). Given to you: extract(salt, ikm) and deriveSecret.
function handshakeSecret(shared: number[]): number[] {
  const zeros = new Array(32).fill(0)
  const early = extract(zeros, zeros)
  // not finished: make a salt from the early secret, then mix in the shared secret
  return early
}
