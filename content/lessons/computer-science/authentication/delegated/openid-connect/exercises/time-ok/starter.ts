// Check the clock claims. "expired" when exp is missing, not a whole number, or leeway seconds or more in the past. "issued in the future" when iat is missing, not a whole number, or more than leeway seconds ahead. Otherwise "ok".
function timeOk(claims: { exp?: unknown; iat?: unknown }, now: number, leeway: number): string {
  const { exp } = claims
  if (!Number.isInteger(exp) || now >= (exp as number) + leeway) return "expired"
  return "ok" // not finished: iat can be wrong too
}
