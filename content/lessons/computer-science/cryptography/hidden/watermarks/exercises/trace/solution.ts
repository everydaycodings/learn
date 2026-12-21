// Return the numbers (places in the list) of every pattern whose score is above the limit, smallest first.
// detect is written above.
function trace(pixels: number[], w: number, h: number, patterns: number[][], limit: number): number[] {
  const accused: number[] = []
  for (let id = 0; id < patterns.length; id++) {
    if (detect(pixels, w, h, patterns[id]) > limit) accused.push(id)
  }
  return accused
}
