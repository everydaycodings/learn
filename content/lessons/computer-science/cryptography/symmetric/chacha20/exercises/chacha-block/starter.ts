// ChaCha20 block: 20 rounds on the 16 state words, add the starting state, write 64 bytes.
// quarterRound(a, b, c, d) is written for you and returns the four new words.
function chachaBlock(state: number[]): number[] {
  const x = state.slice()
  for (let i = 0; i < 10; i++) {
    // column round
    for (const [a, b, c, d] of [[0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15]]) {
      ;[x[a], x[b], x[c], x[d]] = quarterRound(x[a], x[b], x[c], x[d])
    }
    // TODO: the diagonal round, on (0,5,10,15) (1,6,11,12) (2,7,8,13) (3,4,9,14)
  }
  // TODO: add state[i] to x[i], wrapping at 32 bits
  // TODO: write every word as 4 bytes, lowest byte first
  return []
}
