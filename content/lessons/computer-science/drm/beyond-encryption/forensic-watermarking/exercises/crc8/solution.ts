// Return the CRC-8 (polynomial 7, start 0) of a list of bytes: for each byte XOR it into c, then eight times shift c left and, when a 1 fell off the top, XOR in 7. Keep c below 256.
function crc8(bytes: number[]): number {
  let c = 0
  for (const b of bytes) {
    c ^= b
    for (let i = 0; i < 8; i++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff
  }
  return c
}
