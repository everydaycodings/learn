// ALPHABET, joinBits and splitBits are given to you.
// Encode a list of bytes as Base64 text, three bytes at a time, with = padding.
function base64Encode(data: number[]): string {
  let out = ""
  for (let i = 0; i < data.length; i += 3) {
    const group = data.slice(i, i + 3)
    // join, split, look up, then keep group.length + 1 characters and pad with =
  }
  return out
}
