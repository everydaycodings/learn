// AES-128: encrypt one 16-byte block. The helpers above are already written.
function encrypt(block: number[], key: number[]): number[] {
  const roundKeys = keyExpansion(key)
  let state = addRoundKey(block, roundKeys[0]) // round 0
  for (let r = 1; r < 10; r++) {
    state = subBytes(state)
    state = shiftRows(state)
    state = mixColumns(state)
    state = addRoundKey(state, roundKeys[r])
  }
  state = subBytes(state)
  state = shiftRows(state)
  return addRoundKey(state, roundKeys[10])
}
