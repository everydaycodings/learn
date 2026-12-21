// For every inner pixel, return 4 * pixel minus its left, right, upper and lower neighbours.
// The picture is w wide and h high, row by row. Skip the edge pixels. Go along each row, then down.
function highPass(px: number[], w: number, h: number): number[] {
  const out: number[] = []
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      out.push(4 * px[i] - px[i - 1] - px[i + 1] - px[i - w] - px[i + w])
    }
  }
  return out
}
