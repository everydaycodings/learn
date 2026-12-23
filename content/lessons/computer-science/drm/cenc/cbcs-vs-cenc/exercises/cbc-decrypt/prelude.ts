// Given to you: decryptBlock(block) undoes a toy cipher on one 16-byte block (it is not AES, but any fixed 16-byte-to-16-byte
// function is enough to see how the chain works), and xor(a, b) XORs two lists of bytes.
const TOY = Array.from({ length: 16 }, (_, i) => (i * 37 + 11) % 256)
function decryptBlock(block: number[]): number[] {
  return block.map((c, i) => (c - TOY[i] + 256) % 256)
}
const xor = (a: number[], b: number[]): number[] => a.map((x, i) => x ^ b[i])
