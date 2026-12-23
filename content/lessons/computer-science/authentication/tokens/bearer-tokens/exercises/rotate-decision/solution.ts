// Decide what the refresh endpoint does with a token. rec is null (never issued) or { used, expires }.
// Answer "unknown token", "family revoked", "expired", "issue new" (first use), or for a token used before:
// "revoke family" when detect is true, otherwise "refused: used before".
function rotateDecision(rec: { used: boolean; expires: number } | null, familyRevoked: boolean, now: number, detect: boolean): string {
  if (rec === null) return "unknown token"
  if (familyRevoked) return "family revoked"
  if (now >= rec.expires) return "expired"
  if (rec.used) return detect ? "revoke family" : "refused: used before"
  return "issue new"
}
