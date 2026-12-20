// HKDF-Extract. Given to you: hmacSha256(key, message), which returns 32 bytes.
// The salt is the HMAC key and the secret is the message. With no salt, use 32 zero bytes.
function extract(salt: number[], secret: number[]): number[] {
  const key = salt.length ? salt : new Array(32).fill(0)
  return hmacSha256(key, secret)
}
