// Encode bytes as base64url, with no "=" at the end. Given to you: ALPHABET, the 64 characters.
// Take the bytes 3 at a time. Three bytes are one 24-bit number, which you read as four 6-bit numbers, each picking a character.
// A last group of 1 byte gives 2 characters, and a last group of 2 bytes gives 3.
function base64url(bytes: number[]): string {
  let out = ""
  return out // replace this
}
