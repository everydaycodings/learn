// Say whether a submitted token matches the one stored for the session. Refuse a missing or empty token, and compare without stopping at the first difference.
function checkToken(expected: string, got: string | null): boolean {
  if (got === null) return false
  return expected === got // not finished: empty tokens, and compare every character
}
