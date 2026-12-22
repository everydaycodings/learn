// Eve measures Alice's photon in her own basis, sends a new photon in that basis, and Bob measures it. Return the bit Bob reads.
// measure is given above.
function interceptResend(bit: number, aBasis: number, eBasis: number, bBasis: number, eFlip: number, bFlip: number): number {
  const eveBit = measure(bit, aBasis, eBasis, eFlip)
  return 0 // not finished: what does Bob measure, and in which basis was his photon prepared?
}
