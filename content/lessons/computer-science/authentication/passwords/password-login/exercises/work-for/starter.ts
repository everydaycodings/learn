// Hash iterations one failed sign-in spends. stored is the account's cost, or null for a name that does not exist. current is today's cost.
// Every answer must be the same number, so no attempt is quicker than another.
function workFor(stored: number | null, current: number): number {
  if (stored === null) return 0 // not finished: an unknown name must cost as much as a known one
  return stored
}
