// The PKCE code_challenge for a code_verifier (method S256): BASE64URL(SHA256(ASCII(verifier))).
// Given to you: sha256(bytes), utf8(text) and base64url(bytes).
function codeChallenge(verifier: string): string {
  return verifier // not finished: hash the verifier's text, then write the 32 result bytes as base64url
}
