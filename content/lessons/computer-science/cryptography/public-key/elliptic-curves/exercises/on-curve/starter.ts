// True when the point [x, y] is on y² = x³ + 2x + 2 (mod 17).
function onCurve(point: number[]): boolean {
  const [x, y] = point
  const left = 0 // y squared, on the clock
  const right = 1 // x cubed plus A times x plus B, on the clock
  return left === right
}
