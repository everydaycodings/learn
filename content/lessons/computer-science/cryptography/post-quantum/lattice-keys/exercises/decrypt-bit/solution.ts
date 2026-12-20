// Return the hidden bit: 0 if what is left is near 0 on the clock, 1 if it is far from 0.
function decryptBit(u: number[], v: number, s: number[], q: number): number {
  const d = (((v - dotMod(u, s, q)) % q) + q) % q
  return Math.min(d, q - d) > Math.floor(q / 4) ? 1 : 0
}
