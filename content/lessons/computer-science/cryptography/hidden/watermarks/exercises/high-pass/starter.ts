// For every inner pixel, return 4 * pixel minus its left, right, upper and lower neighbours.
// The picture is w wide and h high, row by row. Skip the edge pixels. Go along each row, then down.
function highPass(px: number[], w: number, h: number): number[] {
  const out: number[] = []
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      // TODO: push the value for the pixel at place y * w + x
    }
  }
  return out
}
