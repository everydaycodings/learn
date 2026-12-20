// Pad a message to a multiple of 64 bytes: the message, a byte 0x80, zero bytes, then the length in bits as 8 bytes (big-endian).
function pad(msg: number[]): number[] {
  const zeros = 0 // how many zero bytes? The total must reach a multiple of 64
  const bits = msg.length // the length field counts BITS
  const len = [0, 0, 0, 0, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255]
  return [...msg, ...new Array<number>(zeros).fill(0), ...len] // the 0x80 byte is missing
}
