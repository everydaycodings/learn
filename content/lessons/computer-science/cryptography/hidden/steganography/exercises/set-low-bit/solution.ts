// Return value with its lowest bit replaced by bit (0 or 1).
// 254 is 11111110: the AND clears the lowest bit, the OR puts bit there.
function setLowBit(value: number, bit: number): number {
  return (value & 254) | bit
}
