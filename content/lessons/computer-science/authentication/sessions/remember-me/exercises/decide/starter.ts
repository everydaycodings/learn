// rows maps a selector to [user, hash of the validator, expires]. Return "ok", "malformed", "unknown", "theft" or "expired": the validator is checked before the expiry.
function decide(rows: Record<string, [string, string, number]>, cookie: string, now: number): string {
  const p = parseCookie(cookie)
  if (!p) return "malformed"
  const row = rows[p[0]]
  if (!row) return "unknown"
  return "ok" // not finished: a validator that does not match is theft, and a row at or past its expiry is expired
}
