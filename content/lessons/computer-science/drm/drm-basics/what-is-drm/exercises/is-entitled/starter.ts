// Return true if the table lists this key ID for this user. A user missing from the table has paid for nothing.
function isEntitled(user: string, keyId: string, table: Record<string, string[]>): boolean {
  return false // not finished: is the key ID in this user's list?
}
