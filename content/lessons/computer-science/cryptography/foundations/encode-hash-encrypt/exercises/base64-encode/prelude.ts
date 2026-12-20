const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
function joinBits(chunk: number[]): number {
  return ((chunk[0] ?? 0) << 16) | ((chunk[1] ?? 0) << 8) | (chunk[2] ?? 0)
}
function splitBits(n: number): number[] {
  return [(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63]
}
