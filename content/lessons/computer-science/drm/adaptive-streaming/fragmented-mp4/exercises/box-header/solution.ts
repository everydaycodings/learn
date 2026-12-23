// Return [size, type] from the first 8 bytes of a box: a 32-bit big-endian size, then four letters.
function boxHeader(bytes: number[]): [number, string] {
  const size = bytes[0] * 16777216 + bytes[1] * 65536 + bytes[2] * 256 + bytes[3]
  const type = String.fromCharCode(...bytes.slice(4, 8))
  return [size, type]
}
