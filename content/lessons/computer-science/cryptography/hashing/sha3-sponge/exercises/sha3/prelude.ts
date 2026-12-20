const MASK = (1n << 64n) - 1n
const lane = (h: string): bigint => BigInt("0x" + h) // a lane arrives as 16 hex characters
const hexlane = (v: bigint): string => v.toString(16).padStart(16, "0") // and goes back as 16 hex characters
const rotl64 = (x: bigint, n: number): bigint => ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK // turn a lane left by n bits
const RHO = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14] // turn amounts, lane (x, y) at index x + 5y
const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808An, 0x8000000080008000n, 0x000000000000808Bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008An, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000An,
  0x000000008000808Bn, 0x800000000000008Bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800An, 0x800000008000000An, 0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
] // one constant per round
function theta(state: string[]): string[] {
  const a = state.map(lane)
  const c = [0, 1, 2, 3, 4].map((x) => a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20])
  const d = [0, 1, 2, 3, 4].map((x) => c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1))
  return a.map((l, i) => hexlane(l ^ d[i % 5]))
}
function rhoPi(state: string[]): string[] {
  const a = state.map(lane)
  const b: bigint[] = new Array(25).fill(0n)
  for (let x = 0; x < 5; x++)
    for (let y = 0; y < 5; y++) b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(a[x + 5 * y], RHO[x + 5 * y])
  return b.map(hexlane)
}
function chi(state: string[]): string[] {
  const b = state.map(lane)
  return b.map((l, i) => {
    const row = i - (i % 5), x = i % 5
    return hexlane(l ^ (~b[row + ((x + 1) % 5)] & MASK & b[row + ((x + 2) % 5)]))
  })
}
function keccakRound(state: string[], ir: number): string[] {
  const s = chi(rhoPi(theta(state)))
  return s.map((h, i) => (i === 0 ? hexlane(lane(h) ^ RC[ir]) : h))
}
function keccakF(a: bigint[]): bigint[] {
  for (let ir = 0; ir < 24; ir++) {
    const s = keccakRound(a.map(hexlane), ir)
    a = s.map(lane)
  }
  return a
}
function pad(msg: number[], rate: number, suffix: number): number[] {
  const q = rate - (msg.length % rate)
  if (q === 1) return [...msg, suffix | 0x80]
  return [...msg, suffix, ...new Array<number>(q - 2).fill(0), 0x80]
}
