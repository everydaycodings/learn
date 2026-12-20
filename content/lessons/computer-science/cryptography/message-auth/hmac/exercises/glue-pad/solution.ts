// The bytes SHA-256 appends to a message of `length` bytes: 0x80, then zeros, then the length in bits as 8 bytes.
function gluePad(length: number): number[] {
  const zeros = (55 - length) & 63
  const bits = length * 8
  const size: number[] = []
  for (let i = 7; i >= 0; i--) size.push(Math.floor(bits / 2 ** (8 * i)) % 256)
  return [0x80, ...new Array(zeros).fill(0), ...size]
}
