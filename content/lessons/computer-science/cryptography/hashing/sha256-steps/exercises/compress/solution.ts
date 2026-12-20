function compress(H: number[], w16: number[]): number[] {
  const W = schedule(w16)
  let v = H.slice()
  for (let t = 0; t < 64; t++) v = shaRound(v, K[t], W[t])
  return H.map((x, i) => (x + v[i]) >>> 0)
}
