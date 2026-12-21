// Return the payload of a token as text, or "malformed". Reading is not trusting: do not check the signature here.
// A token is three parts joined by dots. Given to you: decodeText(part), the text a part holds, or null if the part is not valid.
function payloadText(token: string): string {
  const parts = token.split(".")
  if (parts.length !== 3) return "malformed"
  const text = decodeText(parts[1])
  if (text === null || text === "") return "malformed"
  return text
}
