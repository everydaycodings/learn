// Return the letter number (0 to 25) that comes out of one rotor, given the letter number going in, the wiring and how far the rotor is turned.
// ALPHA is given above.
function throughRotor(c: number, wiring: string, offset: number): number {
  return ALPHA.indexOf(wiring[c]) // not finished: where does the turn come in, before and after the wire?
}
