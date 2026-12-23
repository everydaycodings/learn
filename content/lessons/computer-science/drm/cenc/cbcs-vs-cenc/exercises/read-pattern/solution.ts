// The pattern byte of a version 1 tenc box holds two numbers: crypt_byte_block in the high 4 bits, skip_byte_block in the low 4 bits.
// Return them as [crypt, skip].
function readPattern(byte: number): number[] {
  return [byte >> 4, byte & 15]
}
