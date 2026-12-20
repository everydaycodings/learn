// PBKDF2-HMAC-SHA-256 as hex. block, utf8, fromHex and toHex are given above.
function derive(password: string, saltHex: string, iterations: number, length: number): string {
  const key = utf8(password)
  const salt = fromHex(saltHex)
  const out: number[] = []
  // replace this: collect blocks 1, 2, 3 ... until there are enough bytes
  return toHex(out)
}
