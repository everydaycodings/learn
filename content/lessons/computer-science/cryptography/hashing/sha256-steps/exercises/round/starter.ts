// rotr, ch, maj, bigSigma0 and bigSigma1 are written above. v holds the eight variables a to h.
function shaRound(v: number[], k: number, w: number): number[] {
  const [a, b, c, d, e, f, g, h] = v
  const t1 = 0 // h + bigSigma1(e) + ch(e, f, g) + k + w, kept to 32 bits
  const t2 = 0 // bigSigma0(a) + maj(a, b, c), kept to 32 bits
  return [a, b, c, d, e, f, g, h] // build the eight new variables from t1, t2 and the old ones
}
