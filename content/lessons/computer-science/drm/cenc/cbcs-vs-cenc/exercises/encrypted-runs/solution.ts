// Which bytes of one protected range does the cbcs pattern encrypt? The range has `size` bytes. Encrypt crypt blocks of 16 bytes, leave skip blocks
// clear, and repeat. Only whole blocks are encrypted; a partial block at the end stays clear. A pattern with skip 0 (such as 0:0) encrypts every whole block.
// Return the encrypted runs as [start, end] pairs (end not included).
function encryptedRuns(size: number, crypt: number, skip: number): number[][] {
  const blocks = Math.floor(size / 16)
  if (skip === 0) return blocks ? [[0, blocks * 16]] : []
  const out: number[][] = []
  for (let b = 0; b < blocks; b += crypt + skip) out.push([b * 16, Math.min(b + crypt, blocks) * 16])
  return out
}
