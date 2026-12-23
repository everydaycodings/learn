// The server's PKCE check: is `verifier` a valid code_verifier (43 to 128 characters from A-Z a-z 0-9 - . _ ~) whose S256 challenge equals `challenge`?
// Given to you: sha256(bytes), utf8(text) and base64url(bytes).
function verifierOk(verifier: string, challenge: string): boolean {
  return base64url(sha256(utf8(verifier))) === challenge // not finished: a verifier of the wrong length or with other characters must fail first
}
