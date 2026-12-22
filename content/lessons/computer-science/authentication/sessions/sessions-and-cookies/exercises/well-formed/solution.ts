// True only for a string of exactly 32 lowercase hex characters (0 to 9, a to f): the shape of a session id.
function wellFormed(id: string): boolean {
  return /^[0-9a-f]{32}$/.test(id)
}
