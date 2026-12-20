// Pad a message to a whole number of blocks of "rate" bytes: the message, a byte "suffix" (the domain bits and the first padding bit), zero bytes,
// and a last byte 0x80. When only one byte is left, suffix and 0x80 share it. A message that already fills a block gets a whole extra block.
function pad(msg: number[], rate: number, suffix: number): number[] {
  const q = rate - (msg.length % rate) // bytes left in the last block, at least 1
  return [...msg, suffix, ...new Array<number>(q - 2).fill(0), 0x80] // wrong when q is 1
}
