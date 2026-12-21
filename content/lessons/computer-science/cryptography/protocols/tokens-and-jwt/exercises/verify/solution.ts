// Verify a token with the key, at the moment `now`, for the service named `audience`. Return "accepted" or "rejected: <reason>".
// Check in this order, and stop at the first failure:
//   exactly 3 parts, and the header and signature parts must be valid base64url ........ "rejected: malformed"
//   the header's alg must be exactly "HS256" ............................................ "rejected: algorithm"
//   the signature must equal the HMAC-SHA-256 of "header.payload" (the two parts as written) ... "rejected: bad signature"
//   only now read the payload (not valid JSON, or not an object ... "rejected: malformed")
//   exp must be a whole number ......................................................... "rejected: bad exp"
//   now must be before exp ............................................................. "rejected: expired"
//   aud must equal the audience ........................................................ "rejected: wrong audience"
function verifyToken(token: string, key: string, now: number, audience: string): string {
  const parts = token.split(".")
  if (parts.length !== 3) return "rejected: malformed"
  const headerText = decodeText(parts[0])
  const given = base64urlDecode(parts[2])
  if (headerText === null || given === null) return "rejected: malformed"
  let header: unknown
  try {
    header = JSON.parse(headerText)
  } catch {
    return "rejected: malformed"
  }
  if (typeof header !== "object" || header === null || Array.isArray(header)) return "rejected: malformed"
  if ((header as Record<string, unknown>).alg !== "HS256") return "rejected: algorithm"

  const expected = hmacSha256(utf8(key), utf8(parts[0] + "." + parts[1]))
  if (!sameBytes(expected, given)) return "rejected: bad signature"

  const payloadText = decodeText(parts[1])
  let claims: Record<string, unknown>
  try {
    claims = JSON.parse(payloadText ?? "")
  } catch {
    return "rejected: malformed"
  }
  if (typeof claims !== "object" || claims === null || Array.isArray(claims)) return "rejected: malformed"
  if (typeof claims.exp !== "number" || !Number.isInteger(claims.exp)) return "rejected: bad exp"
  if (now >= claims.exp) return "rejected: expired"
  if (claims.aud !== audience) return "rejected: wrong audience"
  return "accepted"
}
