// Return "too short", "on the blocklist" or "ok". The minimum is 15 characters. BLOCKLIST is given above.
function checkPassword(password: string): string {
  if ([...password].length < 15) return "too short"
  if (BLOCKLIST.includes(password.toLowerCase())) return "on the blocklist"
  return "ok"
}
