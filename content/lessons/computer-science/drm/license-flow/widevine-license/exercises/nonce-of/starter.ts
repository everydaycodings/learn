// The request is hex text. Its layout is key ID (16 bytes), nonce (16 bytes), certificate, signature. Return the nonce as hex.
function nonceOf(requestHex: string): string {
  return requestHex.slice(0, 32) // not finished: the nonce starts after the 16-byte key ID. Two hex characters make one byte
}
