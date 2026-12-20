// ALPHABET, joinBits and splitBits are given to you.
// Encode a list of bytes as Base64 text, three bytes at a time, with = padding.
function base64Encode(data: number[]): string {
  let out = ""
  for (let i = 0; i < data.length; i += 3) {
    const group = data.slice(i, i + 3)
    const chars = splitBits(joinBits(group)).map((s) => ALPHABET[s])
    const kept = group.length + 1
    out += chars.slice(0, kept).join("") + "=".repeat(4 - kept)
  }
  return out
}
