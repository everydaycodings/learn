// The bytes the tag must cover. Given to you: be64(n), a number as 8 bytes.
// Return the header, then the nonce, then the ciphertext, then the header length as 8 bytes, then the ciphertext length as 8 bytes.
function macInput(header: number[], nonce: number[], ct: number[]): number[] {
  return [...header, ...nonce, ...ct, ...be64(header.length), ...be64(ct.length)]
}
