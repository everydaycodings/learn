// Which bytes of one protected range does the cbcs pattern encrypt? The range has `size` bytes. Encrypt crypt blocks of 16 bytes, leave skip blocks
// clear, and repeat. Only whole blocks are encrypted; a partial block at the end stays clear. A pattern with skip 0 (such as 0:0) encrypts every whole block.
// Return the encrypted runs as [start, end] pairs (end not included).
function encryptedRuns(size: number, crypt: number, skip: number): number[][] {
  const blocks = Math.floor(size / 16)
  const out: number[][] = []
  // not finished: step through the blocks crypt + skip at a time; each step encrypts crypt blocks, but never past the last whole block
  return out
}
