// digest is a list of bytes (0 to 255). Return its first n bits as a list of 0s and 1s, leftmost bit first.
function digestBits(digest: number[], n: number): number[] {
  return Array.from({ length: n }, (_, i) => (digest[i >> 3] >> (7 - (i & 7))) & 1)
}
