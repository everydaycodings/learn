// Make a signed access token: base64url(header).base64url(payload).base64url(HMAC-SHA-256 of those two joined by a dot).
// Given to you: toBytes(text), b64url(bytes) and hmacSha256(keyBytes, messageBytes), which all work on lists of numbers 0 to 255.
function signToken(payload: string, key: string): string {
  const input = `${b64url(toBytes('{"alg":"HS256","typ":"JWT"}'))}.${b64url(toBytes(payload))}`
  return input // not finished: the signature is missing. Sign `input`, then add a dot and the signature as base64url
}
