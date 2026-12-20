// HKDF-Extract. Given to you: hmacSha256(key, message), which returns 32 bytes.
// The salt is the HMAC key and the secret is the message. With no salt, use 32 zero bytes.
function extract(salt: number[], secret: number[]): number[] {
  return secret // replace this
}
