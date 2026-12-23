// True when the password's hash (40 hex characters) has a suffix seen at least min_count times in the reply for its own prefix.
function isBreached(hash: string, body: string, minCount: number): boolean {
  const suffix = hash.slice(5) // not finished: upper case? and what must the count be?
  return findCount(body, suffix) > 0
}
