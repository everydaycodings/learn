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
  return "accepted" // replace this
}
