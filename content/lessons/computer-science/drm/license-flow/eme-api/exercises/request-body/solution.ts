// Build the Clear Key license request text: JSON with "kids" (each key ID in base64url) and then "type", with no spaces.
function requestBody(kidsHex: string[], type: string): string {
  return JSON.stringify({ kids: kidsHex.map(b64urlOfHex), type })
}
