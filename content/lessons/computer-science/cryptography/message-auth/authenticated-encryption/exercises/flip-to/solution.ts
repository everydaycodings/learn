// Change what a counter-mode ciphertext decrypts to, without the key.
// ct is the ciphertext (a list of bytes). Starting at position offset, the plaintext reads oldText. Return a new
// ciphertext that decrypts to newText there and is the same everywhere else. Both texts have the same length.
function flipTo(ct: number[], offset: number, oldText: string, newText: string): number[] {
  const out = ct.slice()
  for (let i = 0; i < oldText.length; i++) {
    out[offset + i] ^= oldText.charCodeAt(i) ^ newText.charCodeAt(i)
  }
  return out
}
