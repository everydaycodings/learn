// Make a signed token from a header (JSON text), a payload (JSON text) and a key (text): header.payload.signature.
// The first two parts are the base64url of the texts. The signature is the HMAC-SHA-256 of "first.second", written as base64url too.
// Given to you: utf8(text), base64url(bytes) and hmacSha256(key, message), all on lists of bytes.
function signToken(header: string, payload: string, key: string): string {
  const signingInput = base64url(utf8(header)) + "." + base64url(utf8(payload))
  const signature = hmacSha256(utf8(key), utf8(signingInput))
  return signingInput + "." + base64url(signature)
}
