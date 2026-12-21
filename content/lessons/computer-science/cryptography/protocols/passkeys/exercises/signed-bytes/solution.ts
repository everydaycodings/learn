// The bytes the device signs: the authenticator data, then the SHA-256 hash of the client data JSON.
// Given to you: sha256(bytes) and utf8(text), which turns text into a list of bytes.
function signedBytes(authData: number[], clientDataJson: string): number[] {
  return [...authData, ...sha256(utf8(clientDataJson))]
}
