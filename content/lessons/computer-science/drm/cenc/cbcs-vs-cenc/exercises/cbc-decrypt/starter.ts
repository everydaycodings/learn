// Decrypt a run of whole blocks in CBC mode. The first block is chained to iv, each later block to the block of ciphertext before it:
// plaintext block = decryptBlock(block) XOR (the previous ciphertext block, or iv for the first). Use the given decryptBlock and xor.
function cbcDecrypt(data: number[], iv: number[]): number[] {
  const out: number[] = []
  let prev = iv
  for (let i = 0; i + 16 <= data.length; i += 16) {
    const block = data.slice(i, i + 16)
    out.push(...xor(decryptBlock(block), prev))
    // not finished: what should the next block be chained to?
  }
  return out
}
