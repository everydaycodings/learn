// schedule, shaRound and the table K of 64 round constants are written above.
function compress(H: number[], w16: number[]): number[] {
  const W = schedule(w16)
  let v = H.slice()
  // TODO: 64 rounds, v = shaRound(v, K[t], W[t])
  // TODO: add each variable to the matching word of H, keeping 32 bits
  return v
}
