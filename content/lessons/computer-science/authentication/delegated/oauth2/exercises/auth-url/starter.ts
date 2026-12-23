// The authorization URL: base, then ?, then these seven parameters in this order, joined by &, each value percent-encoded:
// response_type=code, client_id, redirect_uri, scope, state, code_challenge, code_challenge_method=S256.
// Given to you: encodeURIComponent(text) percent-encodes text.
function authorizeUrl(base: string, clientId: string, redirectUri: string, scope: string, state: string, challenge: string): string {
  const params = [["response_type", "code"], ["client_id", clientId], ["redirect_uri", redirectUri], ["scope", scope], ["state", state], ["code_challenge", challenge], ["code_challenge_method", "S256"]]
  return base + "?" + params.map(([k, v]) => k + "=" + v).join("&") // not finished: every value must be percent-encoded
}
