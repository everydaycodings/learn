// Return "ok", "not yet valid" or "expired". The slack is skew seconds each way, and notOnOrAfter is the first moment it is no longer good.
function timeWindow(notBefore: number, notOnOrAfter: number, now: number, skew: number): string {
  if (now >= notOnOrAfter) return "expired" // not finished: where does the slack go?
  return now < notBefore ? "not yet valid" : "ok"
}
