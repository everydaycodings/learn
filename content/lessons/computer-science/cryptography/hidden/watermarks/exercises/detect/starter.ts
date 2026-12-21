// Return the score z = S / sqrt(Q), rounded to 2 decimals, or 0 when Q is 0.
// S adds up (high-passed value times the pattern entry at the same pixel). Q adds up (high-passed value) squared.
// highPass and correlate are written above. pattern has one entry per pixel, like pixels.
function detect(pixels: number[], w: number, h: number, pattern: number[]): number {
  const grain = highPass(pixels, w, h)
  const inner: number[] = []
  // TODO: put the pattern entry of every inner pixel in inner, in the same order as grain
  const S = 0 // TODO
  const Q = 0 // TODO
  return Q === 0 ? 0 : Math.round((100 * S) / Math.sqrt(Q)) / 100
}
