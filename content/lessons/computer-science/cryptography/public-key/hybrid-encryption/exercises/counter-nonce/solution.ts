// A nonce from a counter
// Nothing to import: build the list yourself. (A counter is safe as a nonce here only because the key is new for every package.)
function counterNonce(index: number, last: boolean): number[] {
  return [0, 0, 0, 0, 0, 0, 0, (index >>> 24) & 255, (index >>> 16) & 255, (index >>> 8) & 255, index & 255, last ? 1 : 0]
}
