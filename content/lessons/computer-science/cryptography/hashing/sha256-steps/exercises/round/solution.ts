function shaRound(v: number[], k: number, w: number): number[] {
  const [a, b, c, d, e, f, g, h] = v
  const t1 = (h + bigSigma1(e) + ch(e, f, g) + k + w) >>> 0
  const t2 = (bigSigma0(a) + maj(a, b, c)) >>> 0
  return [(t1 + t2) >>> 0, a, b, c, (d + t1) >>> 0, e, f, g]
}
