// From the earlier exercises.
function correlate(a: number[], b: number[]): number {
  let total = 0
  for (let i = 0; i < a.length; i++) total += a[i] * b[i]
  return total
}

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
