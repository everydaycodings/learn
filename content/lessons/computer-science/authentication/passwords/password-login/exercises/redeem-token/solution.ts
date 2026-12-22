// The database keeps {hash, expires, used} for a reset link. Given the token someone offers and the time now (in seconds),
// return "ok", "wrong token", "used" or "expired", checked in that order. sha256Hex is given above.
function redeemToken(stored: { hash: string; expires: number; used: boolean }, offered: string, now: number): string {
  if (sha256Hex(offered) !== stored.hash) return "wrong token"
  if (stored.used) return "used"
  if (now > stored.expires) return "expired"
  return "ok"
}
