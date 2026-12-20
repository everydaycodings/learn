// XOR every byte of the block with one pad byte, and return the new list.
// In TypeScript XOR is the ^ operator, so 5 ^ 3 is 6.
function xorPad(block: number[], pad: number): number[] {
  return block.map((x) => 0) // replace the 0
}
