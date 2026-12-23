// Check a token and say why not: "empty token", "malformed", "algorithm", "bad signature", then the claims result, or "ok".
// Order matters: the algorithm and the signature are checked before the payload is read at all.
// Given to you: decodePart(part), signatureOf(input, key), sameText(a, b) and checkClaims(exp, aud, now, want).
function verifyToken(token: string, key: string, now: number, want: string): string {
  if (token === "") return "empty token"
  const parts = token.split(".")
  if (parts.length !== 3) return "malformed"
  const header = decodePart(parts[0])
  if (header === null) return "malformed"
  if (header.alg !== "HS256") return "algorithm"
  if (!sameText(signatureOf(`${parts[0]}.${parts[1]}`, key), parts[2])) return "bad signature"
  const claims = decodePart(parts[1])
  if (claims === null) return "malformed"
  return checkClaims(claims.exp, claims.aud, now, want)
}
