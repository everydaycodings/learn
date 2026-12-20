// Put up to three bytes side by side as one 24-bit number. A missing byte counts as 0.
// << moves bits left: 1 << 8 is 256.
function joinBits(chunk: number[]): number {
  const a = chunk[0] ?? 0
  const b = chunk[1] ?? 0
  const c = chunk[2] ?? 0
  return (a << 16) | (b << 8) | c
}
