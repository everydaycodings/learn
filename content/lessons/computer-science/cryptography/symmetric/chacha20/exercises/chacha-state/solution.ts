// Build the 16 starting words of one ChaCha20 block from a 32-byte key, a block counter and a 12-byte nonce.
function chachaState(key: number[], counter: number, nonce: number[]): number[] {
  const le = (b: number[], i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0
  const state = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574] // the four constants
  for (let i = 0; i < 8; i++) state.push(le(key, 4 * i))
  state.push(counter)
  for (let i = 0; i < 3; i++) state.push(le(nonce, 4 * i))
  return state
}
