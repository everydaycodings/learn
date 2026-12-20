// PBKDF2-HMAC-SHA-256 as hex. block, utf8, fromHex and toHex are given above.
function derive(password: string, saltHex: string, iterations: number, length: number): string {
  const key = utf8(password)
  const salt = fromHex(saltHex)
  const out: number[] = []
  for (let index = 1; out.length < length; index++) out.push(...block(key, salt, iterations, index))
  return toHex(out.slice(0, length))
}
