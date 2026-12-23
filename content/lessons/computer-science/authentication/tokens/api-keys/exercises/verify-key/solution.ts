// Check a key against the table of rows (id to {hash, scopes, revoked}). Answer "ok" or the first reason in this order: the key's own checks, "unknown" (no row with that id),
// "wrong" (the hash of the secret does not match), "revoked", "scope" (the row does not list the scope the request needs).
// Given to you: checkKey(key) (as in the last exercise), sha256Hex(text) and sameText(a, b), which compares two texts without stopping at the first difference.
function verifyKey(rows: Record<string, { hash: string; scopes: string[]; revoked: boolean }>, key: string, need: string): string {
  const why = checkKey(key)
  if (why !== "ok") return why
  const parts = key.split("_")
  const row = rows[parts[2]]
  if (!row) return "unknown"
  if (!sameText(row.hash, sha256Hex(parts[3]))) return "wrong"
  if (row.revoked) return "revoked"
  if (!row.scopes.includes(need)) return "scope"
  return "ok"
}
