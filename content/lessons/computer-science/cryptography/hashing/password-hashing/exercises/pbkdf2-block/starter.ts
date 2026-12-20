// Block 1 of PBKDF2-HMAC-SHA-256, as hex. hmacSha256, utf8, fromHex and toHex are given above.
function pbkdf2Block(password: string, saltHex: string, iterations: number): string {
  const key = utf8(password)
  const salt = fromHex(saltHex)
  let u = hmacSha256(key, [...salt, 0, 0, 0, 1]) // U1
  let t = u
  // replace this: more iterations are needed
  return toHex(t)
}
