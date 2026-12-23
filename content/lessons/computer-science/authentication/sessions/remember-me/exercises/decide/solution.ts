// rows maps a selector to [user, hash of the validator, expires]. Return "ok", "malformed", "unknown", "theft" or "expired": the validator is checked before the expiry.
function decide(rows: Record<string, [string, string, number]>, cookie: string, now: number): string {
  const p = parseCookie(cookie)
  if (!p) return "malformed"
  const row = rows[p[0]]
  if (!row) return "unknown"
  if (!same(sha256Hex(p[1]), row[1])) return "theft"
  if (now >= row[2]) return "expired"
  return "ok"
}
