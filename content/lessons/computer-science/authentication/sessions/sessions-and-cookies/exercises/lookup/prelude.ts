// Given to you: wellFormed(id) is true for exactly 32 lowercase hex characters.
// rows maps an id to [user, created, seen]. A user of "" means nobody has logged in to that session yet.
function wellFormed(id: string): boolean {
  return /^[0-9a-f]{32}$/.test(id)
}
