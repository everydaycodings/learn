// Replace each byte of the state with its S-box entry: SBOX[byte].
function subBytes(state: number[]): number[] {
  return state.map((b) => b) // not finished: this keeps every byte as it was
}
