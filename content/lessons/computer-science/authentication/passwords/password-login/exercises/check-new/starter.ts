// "ok", or the reason a new password is refused: too short (under 15 characters), too long (over 128), or blocklist (known, in any capitals).
// BLOCKLIST is given above.
function checkNew(password: string): string {
  const n = [...password].length
  if (n < 15) return "too short"
  return "ok" // not finished: what else must be refused?
}
