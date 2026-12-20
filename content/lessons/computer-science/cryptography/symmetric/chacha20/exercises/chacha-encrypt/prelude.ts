function rotl32(x: number, n: number): number {
  return ((x << n) | (x >>> (32 - n))) >>> 0
}
function quarterRound(a: number, b: number, c: number, d: number): number[] {
  a = (a + b) >>> 0
  d = rotl32(d ^ a, 16)
  c = (c + d) >>> 0
  b = rotl32(b ^ c, 12)
  a = (a + b) >>> 0
  d = rotl32(d ^ a, 8)
  c = (c + d) >>> 0
  b = rotl32(b ^ c, 7)
  return [a, b, c, d]
}
function chachaState(key: number[], counter: number, nonce: number[]): number[] {
  const le = (b: number[], i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0
  const state = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574]
  for (let i = 0; i < 8; i++) state.push(le(key, 4 * i))
  state.push(counter)
  for (let i = 0; i < 3; i++) state.push(le(nonce, 4 * i))
  return state
}
// Your last exercise, one block of 64 keystream bytes for a key, a counter and a nonce.
function block(key: number[], counter: number, nonce: number[]): number[] {
  const state = chachaState(key, counter, nonce)
  const x = state.slice()
  for (let i = 0; i < 10; i++) {
    for (const [a, b, c, d] of [[0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15], [0, 5, 10, 15], [1, 6, 11, 12], [2, 7, 8, 13], [3, 4, 9, 14]]) {
      ;[x[a], x[b], x[c], x[d]] = quarterRound(x[a], x[b], x[c], x[d])
    }
  }
  return x.flatMap((v, i) => {
    const w = (v + state[i]) >>> 0
    return [w & 255, (w >>> 8) & 255, (w >>> 16) & 255, (w >>> 24) & 255]
  })
}
