// ECDSA signatures (r, s) and (r, 19 - s) are both valid. Return the "low" one: the smaller of s and 19 - s.
function lowS(s: number): number {
  return Math.min(s, 19 - s)
}
