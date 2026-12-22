// Return how many bits at the start of this hex text are zero. Each hex digit is 4 bits.
function zeroBits(h: string): number {
  let n = 0
  for (const c of h) {
    const v = parseInt(c, 16)
    if (v === 0) n += 4
    else return n + 4 - v.toString(2).length
  }
  return n
}
