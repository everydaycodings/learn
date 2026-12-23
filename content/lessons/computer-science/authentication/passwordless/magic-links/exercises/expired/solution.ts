// Say whether a link has run out: it is dead from the second issued + ttl, so at that second it is already expired.
function expired(issued: number, now: number, ttl: number): boolean {
  return now >= issued + ttl
}
