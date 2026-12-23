// Return the claims of an ID token as an object. This only reads the token: it does not check anything.
function readClaims(token: string): Record<string, unknown> {
  return JSON.parse(b64urlToText(token.split(".")[1]))
}
