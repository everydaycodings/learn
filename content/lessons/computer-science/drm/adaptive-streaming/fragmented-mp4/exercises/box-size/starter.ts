// Return how many bytes the box at pos takes, or -1 if its header cannot be right. The parent ends at end.
function boxSize(bytes: number[], pos: number, end: number): number {
  if (end - pos < 8) return -1
  const u32 = (o: number) => bytes[o] * 16777216 + bytes[o + 1] * 65536 + bytes[o + 2] * 256 + bytes[o + 3]
  const size = u32(pos)
  // not finished: what do a size of 1 and a size of 0 mean, and which sizes are impossible?
  return size
}
