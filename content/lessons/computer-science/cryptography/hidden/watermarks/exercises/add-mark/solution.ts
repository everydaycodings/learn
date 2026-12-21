// Add strength * pattern[i] to every grey value, and keep each result between 0 and 255.
function addMark(pixels: number[], pattern: number[], strength: number): number[] {
  return pixels.map((v, i) => Math.max(0, Math.min(255, v + strength * pattern[i])))
}
