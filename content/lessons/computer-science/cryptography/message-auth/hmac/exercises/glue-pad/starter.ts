// The bytes SHA-256 appends to a message of `length` bytes: 0x80, then zeros, then the length in bits as 8 bytes.
function gluePad(length: number): number[] {
  return [0x80] // replace this: add the zeros and the 8 length bytes
}
