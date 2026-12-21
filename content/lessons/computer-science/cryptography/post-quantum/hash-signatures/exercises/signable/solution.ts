// known[i] is [has0, has1]: whether the attacker holds the secret for a 0 and for a 1 at position i.
// Return how many different digests they can now sign.
function signable(known: boolean[][]): number {
  return known.reduce((t, [a, b]) => t * (a && b ? 2 : 1), 1)
}
