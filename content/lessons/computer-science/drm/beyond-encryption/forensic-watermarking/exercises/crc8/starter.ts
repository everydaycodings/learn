// Return the CRC-8 (polynomial 7, start 0) of a list of bytes: for each byte XOR it into c, then eight times shift c left and, when a 1 fell off the top, XOR in 7. Keep c below 256.
function crc8(bytes: number[]): number {
  let c = 0
  for (const b of bytes) {
    c ^= b
    // not finished: eight times, shift left and fold in 7 when a 1 falls off the top
  }
  return c
}
