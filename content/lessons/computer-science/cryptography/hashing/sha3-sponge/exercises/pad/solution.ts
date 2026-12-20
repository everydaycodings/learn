function pad(msg: number[], rate: number, suffix: number): number[] {
  const q = rate - (msg.length % rate)
  if (q === 1) return [...msg, suffix | 0x80]
  return [...msg, suffix, ...new Array<number>(q - 2).fill(0), 0x80]
}
