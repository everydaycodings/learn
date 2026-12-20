// Combine a message byte and a key byte: the result has a 1 only where the two bits differ.
function xorByte(a: number, b: number): number {
  return a ^ b
}
