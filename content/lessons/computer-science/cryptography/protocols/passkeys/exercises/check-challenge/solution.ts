// Is this login's challenge good? It must be the one we issued, not used before, and not expired.
// issued and submitted are base64url text. expires and now are seconds on the server's clock. used says whether we have already accepted it.
function challengeOk(issued: string, submitted: string, expires: number, now: number, used: boolean): boolean {
  return submitted === issued && !used && now < expires
}
