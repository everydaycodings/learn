// What to do with a breach count at "signup" or "login". A count of null means the check could not be made.
function decide(event: string, count: number | null): string {
  if (count === null) return "accept, check again later" // not finished: a count above 0, and the other events
  return "accept"
}
