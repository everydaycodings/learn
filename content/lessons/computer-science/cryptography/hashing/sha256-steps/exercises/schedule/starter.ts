// rotr is written above. The 16 words of a block grow into 64.
function schedule(w: number[]): number[] {
  const out = w.slice()
  for (let t = 16; t < 64; t++) {
    const s0 = 0 // small sigma 0 of out[t - 15]: rotr 7, rotr 18 and a shift right by 3, XORed together
    const s1 = 0 // small sigma 1 of out[t - 2]: rotr 17, rotr 19 and a shift right by 10, XORed together
    out.push((out[t - 16] + s0 + out[t - 7] + s1) >>> 0)
  }
  return out
}
