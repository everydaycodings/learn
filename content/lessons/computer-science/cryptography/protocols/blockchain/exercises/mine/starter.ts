// Return the smallest nonce, counting up from 0, whose block hash starts with at least k zero bits.
// zeroBits and blockHash are given above.
function mine(prev: string, root: string, k: number): number {
  let nonce = 0
  // not finished: keep adding 1 to nonce while the hash has fewer than k zero bits
  return nonce
}
