// Return how many segments it takes to spell `bits` bits when each segment has `variants` variants (2, 4, 8, ...): each segment carries one bit for every time you can halve the variants. Round up.
function segmentsNeeded(bits: number, variants: number): number {
  let per = 0
  for (let v = variants; v > 1; v = v / 2) per++
  return bits / per // not finished: what if the bits do not fill the last segment?
}
