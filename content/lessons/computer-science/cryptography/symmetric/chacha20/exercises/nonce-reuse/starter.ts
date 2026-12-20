// Two messages were encrypted with the same key and nonce. You hold both ciphertexts and the start of the first message.
// Return the same number of bytes of the second message.
function recoverReused(c1: number[], c2: number[], known1: number[]): number[] {
  return known1.map((k, i) => 0) // replace the 0
}
