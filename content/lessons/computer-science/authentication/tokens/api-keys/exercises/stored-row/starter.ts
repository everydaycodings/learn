// What the server keeps for a good key: its id and the SHA-256 hash of its secret piece, never the secret.
// Given to you: sha256Hex(text), which returns the hash as 64 hex characters.
function storedRow(key: string): string[] {
  const parts = key.split("_")
  return [parts[2], parts[3]] // not finished: the second item must be the hash of the secret, not the secret
}
