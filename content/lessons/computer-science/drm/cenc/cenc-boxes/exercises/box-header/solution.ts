// Read the header of the box that starts at the first byte of data: a 4-byte size (big end first), then 4 letters. Return [size, type].
function boxHeader(data: number[]): [number, string] {
  const size = data[0] * 2 ** 24 + data[1] * 2 ** 16 + data[2] * 2 ** 8 + data[3]
  return [size, String.fromCharCode(...data.slice(4, 8))]
}
