// Say whether a one-use token is "ok", "used" or "expired": it dies at expiresAt, and usedAt is null until it is spent.
function tokenState(expiresAt: number, usedAt: number | null, now: number): string {
  if (usedAt !== null) return "used"
  return expiresAt >= now ? "ok" : "expired" // not finished: is a token alive at the very second it expires?
}
