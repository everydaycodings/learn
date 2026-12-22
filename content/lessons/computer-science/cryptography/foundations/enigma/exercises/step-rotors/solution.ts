// Return the three window positions [left, middle, right] after one key press, with the double step.
// NOTCH is given above.
function stepRotors(pos: number[]): number[] {
  const [left, mid, right] = pos
  const midOnNotch = mid === NOTCH[1]
  const rightOnNotch = right === NOTCH[2]
  return [midOnNotch ? (left + 1) % 26 : left, midOnNotch || rightOnNotch ? (mid + 1) % 26 : mid, (right + 1) % 26]
}
