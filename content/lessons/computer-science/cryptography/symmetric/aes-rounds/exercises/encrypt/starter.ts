// AES-128: encrypt one 16-byte block. The helpers above are already written.
function encrypt(block: number[], key: number[]): number[] {
  const roundKeys = keyExpansion(key)
  let state = addRoundKey(block, roundKeys[0]) // round 0
  // TODO: rounds 1 to 9: subBytes, shiftRows, mixColumns, addRoundKey with roundKeys[r].
  // TODO: round 10: subBytes, shiftRows, addRoundKey with roundKeys[10]. No mixColumns.
  return state
}
