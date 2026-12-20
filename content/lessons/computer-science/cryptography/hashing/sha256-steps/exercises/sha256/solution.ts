function sha256(msg: number[]): number[] {
  const padded = pad(msg)
  let H = H0.slice()
  for (let i = 0; i < padded.length; i += 64) {
    const w: number[] = []
    for (let j = 0; j < 16; j++) {
      const o = i + 4 * j
      w.push(((padded[o] << 24) | (padded[o + 1] << 16) | (padded[o + 2] << 8) | padded[o + 3]) >>> 0)
    }
    H = compress(H, w)
  }
  return H.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
}
