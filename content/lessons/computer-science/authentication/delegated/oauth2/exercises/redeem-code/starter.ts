// The token endpoint's checks on an authorization code, in this order. Return "used" if the code was used already, "expired" if now is at or after grant.expires,
// "client" if the client_id differs, "redirect" if the redirect_uri differs, "pkce" if the verifier fails, else "ok". On "ok", also set grant.used to true.
// Given to you: verifierOk(verifier, challenge).
type Grant = { client: string; redirect: string; challenge: string; expires: number; used: boolean }
type Req = { client_id: string; redirect_uri: string; code_verifier: string; now: number }
function redeem(grant: Grant, req: Req): string {
  if (grant.used) return "used"
  // not finished: expired, wrong client, wrong redirect, wrong verifier, and then mark the code used
  return "ok"
}
