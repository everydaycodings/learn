// Return how many bytes the box at pos takes, or -1 if its header cannot be right. The parent ends at end.
function boxSize(bytes: number[], pos: number, end: number): number {
  if (end - pos < 8) return -1
  const u32 = (o: number) => bytes[o] * 16777216 + bytes[o + 1] * 65536 + bytes[o + 2] * 256 + bytes[o + 3]
  let size = u32(pos)
  let header = 8
  if (size === 1) {
    if (end - pos < 16) return -1
    size = u32(pos + 8) * 4294967296 + u32(pos + 12)
    header = 16
  } else if (size === 0) {
    size = end - pos
  }
  if (size < header || size > end - pos) return -1
  return size
}
