// Turn base32 text (RFC 4648: the letters A to Z, then 2 to 7) into bytes. Ignore case, spaces, dashes and = padding.
function base32Decode(text: string): number[] {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
  return [] // not finished: each letter is 5 bits (its place in the alphabet); join the bits, then cut them into 8-bit bytes
}
