// Open an encrypt-then-MAC message. Given to you: ctr(data, nonce), macOf(bytes), macInput(header, nonce, ct)
// and sameBytes(a, b), a comparison that takes the same time wherever the two lists differ.
// Return the plaintext, or null if the tag does not fit. Do not decrypt anything unless it fits.
function openEtm(header: number[], nonce: number[], ct: number[], tag: number[]): number[] | null {
  const want = macOf(macInput(header, nonce, ct))
  if (!sameBytes(want, tag)) return null
  return ctr(ct, nonce)
}
