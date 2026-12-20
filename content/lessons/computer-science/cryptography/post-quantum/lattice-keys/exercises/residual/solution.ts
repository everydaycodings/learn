// How far is b from row·s on the clock? A signed number from -48 to 48 (for q = 97): the short way round.
function residual(row: number[], s: number[], b: number, q: number): number {
  const gap = (((b - dotMod(row, s, q)) % q) + q) % q
  return gap > q / 2 ? gap - q : gap
}
