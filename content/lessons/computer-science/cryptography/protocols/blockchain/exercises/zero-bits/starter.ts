// Return how many bits at the start of this hex text are zero. Each hex digit is 4 bits.
function zeroBits(h: string): number {
  let n = 0
  for (const c of h) {
    const v = parseInt(c, 16)
    if (v === 0) n += 4
    // not finished: at the first digit that is not 0, how many of its 4 bits are zero before its first 1? Add them and stop.
  }
  return n
}
