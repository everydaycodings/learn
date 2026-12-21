// Check the time claims of a payload (JSON text) at the moment `now`, forgiving `leeway` seconds of clock error.
// exp must be a whole number, or the answer is "bad exp". The token is "expired" when now >= exp + leeway.
// nbf is optional. If it is there it must be a whole number ("bad nbf"), and the token is "not yet valid" when now + leeway < nbf.
// Check exp first, then nbf. Return "ok" if everything passes.
function checkTimes(payload: string, now: number, leeway: number): string {
  const claims = JSON.parse(payload)
  const whole = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v)
  if (!whole(claims.exp)) return "bad exp"
  if (now >= claims.exp + leeway) return "expired"
  if (claims.nbf !== undefined) {
    if (!whole(claims.nbf)) return "bad nbf"
    if (now + leeway < claims.nbf) return "not yet valid"
  }
  return "ok"
}
