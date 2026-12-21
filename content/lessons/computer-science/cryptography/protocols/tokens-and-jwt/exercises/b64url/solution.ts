// Encode bytes as base64url, with no "=" at the end. Given to you: ALPHABET, the 64 characters.
// Take the bytes 3 at a time. Three bytes are one 24-bit number, which you read as four 6-bit numbers, each picking a character.
// A last group of 1 byte gives 2 characters, and a last group of 2 bytes gives 3.
function base64url(bytes: number[]): string {
  let out = ""
  for (let i = 0; i < bytes.length; i += 3) {
    const group = bytes.slice(i, i + 3)
    const n = ((group[0] ?? 0) << 16) | ((group[1] ?? 0) << 8) | (group[2] ?? 0)
    for (let k = 0; k < group.length + 1; k++) out += ALPHABET[(n >> (18 - 6 * k)) & 63]
  }
  return out
}
