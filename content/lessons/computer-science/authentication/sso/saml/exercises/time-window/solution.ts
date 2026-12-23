// Return "ok", "not yet valid" or "expired". The slack is skew seconds each way, and notOnOrAfter is the first moment it is no longer good.
function timeWindow(notBefore: number, notOnOrAfter: number, now: number, skew: number): string {
  if (notBefore > now + skew) return "not yet valid"
  if (now - skew >= notOnOrAfter) return "expired"
  return "ok"
}
