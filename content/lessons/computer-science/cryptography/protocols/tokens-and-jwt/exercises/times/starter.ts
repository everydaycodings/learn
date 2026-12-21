// Check the time claims of a payload (JSON text) at the moment `now`, forgiving `leeway` seconds of clock error.
// exp must be a whole number, or the answer is "bad exp". The token is "expired" when now >= exp + leeway.
// nbf is optional. If it is there it must be a whole number ("bad nbf"), and the token is "not yet valid" when now + leeway < nbf.
// Check exp first, then nbf. Return "ok" if everything passes.
function checkTimes(payload: string, now: number, leeway: number): string {
  return "ok" // replace this
}
