// Return the score z = S / sqrt(Q), rounded to 2 decimals, or 0 when Q is 0.
// S adds up (high-passed value times the pattern entry at the same pixel). Q adds up (high-passed value) squared.
// highPass and correlate are written above. pattern has one entry per pixel, like pixels.
function detect(pixels: number[], w: number, h: number, pattern: number[]): number {
  const grain = highPass(pixels, w, h)
  const inner: number[] = []
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) inner.push(pattern[y * w + x])
  }
  const S = correlate(grain, inner)
  const Q = correlate(grain, grain)
  return Q === 0 ? 0 : Math.round((100 * S) / Math.sqrt(Q)) / 100
}
