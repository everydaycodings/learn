// Return sha256(salt, then password) as hex text.
// salt is a list of bytes, password is text. sha256, utf8 and toHex are given above.
function saltedHash(salt: number[], password: string): string {
  return toHex(sha256([...salt, ...utf8(password)]))
}
