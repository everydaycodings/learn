// True only for a string of exactly 32 lowercase hex characters (0 to 9, a to f): the shape of a session id.
function wellFormed(id: string): boolean {
  return id.length === 32 // not finished: what must each character be?
}
