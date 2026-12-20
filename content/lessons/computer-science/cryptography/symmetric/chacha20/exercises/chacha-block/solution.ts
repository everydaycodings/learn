// ChaCha20 block: 20 rounds on the 16 state words, add the starting state, write 64 bytes.
// quarterRound(a, b, c, d) is written for you and returns the four new words.
function chachaBlock(state: number[]): number[] {
  const x = state.slice()
  for (let i = 0; i < 10; i++) {
    // column round
    for (const [a, b, c, d] of [[0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15]]) {
      ;[x[a], x[b], x[c], x[d]] = quarterRound(x[a], x[b], x[c], x[d])
    }
    // diagonal round
    for (const [a, b, c, d] of [[0, 5, 10, 15], [1, 6, 11, 12], [2, 7, 8, 13], [3, 4, 9, 14]]) {
      ;[x[a], x[b], x[c], x[d]] = quarterRound(x[a], x[b], x[c], x[d])
    }
  }
  const out: number[] = []
  for (let i = 0; i < 16; i++) {
    const w = (x[i] + state[i]) >>> 0 // the final addition
    out.push(w & 255, (w >>> 8) & 255, (w >>> 16) & 255, (w >>> 24) & 255)
  }
  return out
}
