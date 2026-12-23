// Check a token and say why not: "empty token", "malformed", "algorithm", "bad signature", then the claims result, or "ok".
// Order matters: the algorithm and the signature are checked before the payload is read at all.
// Given to you: decodePart(part), signatureOf(input, key), sameText(a, b) and checkClaims(exp, aud, now, want).
function verifyToken(token: string, key: string, now: number, want: string): string {
  if (token === "") return "empty token"
  const parts = token.split(".")
  if (parts.length !== 3) return "malformed"
  const header = decodePart(parts[0])
  if (header === null) return "malformed"
  return "ok" // not finished: refuse an algorithm that is not HS256, then a wrong signature, then read the claims and check them
}
