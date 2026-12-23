// What the server keeps for a link: the address, the SHA-256 hash of the token (never the token), the device cookie id and the second the link dies.
// Given to you: sha256Hex(text), which returns the hash as 64 hex characters. A link lives for 600 seconds.
function storedRow(email: string, token: string, device: string, now: number): (string | number)[] {
  return [email, token, device, now] // not finished: which of these must not be stored as it is, and when does the link die?
}
