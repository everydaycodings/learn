// Write a counter as 8 bytes, the biggest byte first. 1 becomes [0, 0, 0, 0, 0, 0, 0, 1].
function counterBytes(counter: number): number[] {
  const out: number[] = []
  let c = counter
  for (let i = 0; i < 8; i++) {
    out.unshift(c % 256)
    c = Math.floor(c / 256)
  }
  return out
}
