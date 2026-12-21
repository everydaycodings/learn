// Check the header part of a token. Return "malformed" if it is not base64url holding a JSON object,
// "algorithm" if its "alg" is anything but exactly the allowed one, and "ok" otherwise.
// Given to you: decodeText(part), the text a part holds, or null if the part is not valid.
function checkHeader(headerPart: string, allowed: string): string {
  return "ok" // replace this
}
