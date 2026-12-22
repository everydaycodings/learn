// Return the list of offsets (0 is the start of the ciphertext) where the guessed plaintext could sit: no letter of the crib may equal the ciphertext letter under it.
function cribOffsets(cipher: string, crib: string): number[] {
  const found: number[] = []
  for (let at = 0; at + crib.length <= cipher.length; at++) {
    if ([...crib].every((ch, i) => ch !== cipher[at + i])) found.push(at)
  }
  return found
}
