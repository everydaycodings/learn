// k times the point p, using about two additions per bit of k. add(p, q) is given; null is infinity.
function multiply(k: number, p: number[]): number[] | null {
  let result: number[] | null = null
  for (const bit of k.toString(2)) {
    result = add(result, result)
    if (bit === "1") result = add(result, p)
  }
  return result
}
