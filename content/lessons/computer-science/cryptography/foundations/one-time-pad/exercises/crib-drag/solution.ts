// c1 and c2 were locked with the same pad. Suppose message 1 contains `guess` starting at position `at`.
// Return the letters message 2 would then have at those positions. xorMessages is already defined for you.
function cribGuess(c1: number[], c2: number[], guess: number[], at: number): number[] {
  const leaked = xorMessages(c1, c2)
  return guess.map((g, i) => leaked[at + i] ^ g)
}
