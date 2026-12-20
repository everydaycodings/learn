// Encrypt-then-MAC. Given to you: ctr(data, nonce) (AES-128 counter mode), macOf(bytes) (HMAC-SHA-256 with the MAC key)
// and macInput(header, nonce, ct) from the last exercise.
// Return the ciphertext followed by the 32-byte tag, as one list.
function sealEtm(header: number[], nonce: number[], plaintext: number[]): number[] {
  const ct = ctr(plaintext, nonce)
  const tag = macOf(macInput(header, nonce, ct))
  return [...ct, ...tag]
}
