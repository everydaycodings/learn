function schedule(w: number[]): number[] {
  const out = w.slice()
  for (let t = 16; t < 64; t++) {
    const s0 = rotr(out[t - 15], 7) ^ rotr(out[t - 15], 18) ^ (out[t - 15] >>> 3)
    const s1 = rotr(out[t - 2], 17) ^ rotr(out[t - 2], 19) ^ (out[t - 2] >>> 10)
    out.push((out[t - 16] + s0 + out[t - 7] + s1) >>> 0)
  }
  return out
}
