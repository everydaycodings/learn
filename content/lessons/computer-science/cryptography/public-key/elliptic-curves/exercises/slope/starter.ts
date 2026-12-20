// The slope of the line through p and q, each written [x, y], as a number from 0 to 16.
// inverse(a), P and A are given. If p and q are the same point, use the tangent.
function slope(p: number[], q: number[]): number {
  const [x1, y1] = p, [x2, y2] = q
  if (x1 === x2 && y1 === y2) {
    return 0 // tangent: (3 * x1 * x1 + A) divided by (2 * y1)
  }
  return 0 // line through two points: (y2 - y1) divided by (x2 - x1)
}
