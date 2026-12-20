function pad(msg: number[]): number[] {
  const zeros = (55 - msg.length) & 63
  const bits = msg.length * 8
  const len = [0, 0, 0, 0, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255]
  return [...msg, 0x80, ...new Array<number>(zeros).fill(0), ...len]
}
