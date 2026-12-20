// A number as 8 bytes, most significant first.
function be64(n: number): number[] {
  return Array.from({ length: 8 }, (_, i) => Math.floor(n / 2 ** (8 * (7 - i))) & 255)
}
