// Build the 16 starting words of one ChaCha20 block from a 32-byte key, a block counter and a 12-byte nonce.
function chachaState(key: number[], counter: number, nonce: number[]): number[] {
  const state = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574] // the four constants
  // TODO: 8 key words, each 4 bytes read little-endian (first byte is the lowest)
  // TODO: the counter, as it is
  // TODO: 3 nonce words, read the same way
  return state
}
