// For each pixel (three values in a row: red, green, blue) give the last bit of red XOR the last bit of green.
// Return one 0 or 1 per pixel.
function relationPlane(values: number[]): number[] {
  const out: number[] = []
  for (let i = 0; i + 2 < values.length; i += 3) {
    out.push((values[i] ^ values[i + 1]) & 1)
  }
  return out
}
