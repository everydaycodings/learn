// Return the bit a detector reads: the photon's own bit when the bases match, otherwise the coin flip.
function measure(bit: number, prepBasis: number, measBasis: number, flip: number): number {
  return prepBasis === measBasis ? bit : flip
}
