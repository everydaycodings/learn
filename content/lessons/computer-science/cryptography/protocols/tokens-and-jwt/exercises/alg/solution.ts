// Check the header part of a token. Return "malformed" if it is not base64url holding a JSON object,
// "algorithm" if its "alg" is anything but exactly the allowed one, and "ok" otherwise.
// Given to you: decodeText(part), the text a part holds, or null if the part is not valid.
function checkHeader(headerPart: string, allowed: string): string {
  const text = decodeText(headerPart)
  if (text === null) return "malformed"
  let header: unknown
  try {
    header = JSON.parse(text)
  } catch {
    return "malformed"
  }
  if (typeof header !== "object" || header === null || Array.isArray(header)) return "malformed"
  return (header as Record<string, unknown>).alg === allowed ? "ok" : "algorithm"
}
