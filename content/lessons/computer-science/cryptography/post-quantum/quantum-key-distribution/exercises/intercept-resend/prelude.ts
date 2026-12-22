// Given to you: the detector rule from the first exercise.
// measure(bit, prepBasis, measBasis, flip) gives the photon's bit when the bases match, and the flip when they do not.
function measure(bit: number, prepBasis: number, measBasis: number, flip: number): number {
  return prepBasis === measBasis ? bit : flip
}
