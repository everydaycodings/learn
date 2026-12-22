// Return the three window positions [left, middle, right] after one key press, with the double step.
// NOTCH is given above.
function stepRotors(pos: number[]): number[] {
  const [left, mid, right] = pos
  return [left, mid, (right + 1) % 26] // not finished: when do the middle and left rotors move?
}
