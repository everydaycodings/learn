// Return true if the table lists this key ID for this user. A user missing from the table has paid for nothing.
function isEntitled(user: string, keyId: string, table: Record<string, string[]>): boolean {
  return (table[user] ?? []).includes(keyId)
}
