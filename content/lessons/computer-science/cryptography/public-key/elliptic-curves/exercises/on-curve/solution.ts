// True when the point [x, y] is on y² = x³ + 2x + 2 (mod 17).
function onCurve(point: number[]): boolean {
  const [x, y] = point
  const left = (y * y) % P
  const right = (x * x * x + A * x + B) % P
  return left === right
}
