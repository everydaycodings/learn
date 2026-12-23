// Given to you: b64urlToText(part) turns one base64url part of a token back into text.
function b64urlToText(part: string): string {
  const b64 = part.replaceAll("-", "+").replaceAll("_", "/")
  return new TextDecoder().decode(Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0)))
}
