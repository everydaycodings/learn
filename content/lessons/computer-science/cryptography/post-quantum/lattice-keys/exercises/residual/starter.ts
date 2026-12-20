// How far is b from row·s on the clock? A signed number from -48 to 48 (for q = 97): the short way round.
function residual(row: number[], s: number[], b: number, q: number): number {
  return b - dotMod(row, s, q) // not finished: this ignores that the clock wraps
}
