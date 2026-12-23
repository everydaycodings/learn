// Build the Clear Key license for these key IDs (hex) and session type: a JWK Set text with kty, k and kid for each key, then type. If any key ID is unknown, return "unknown-kid".
function buildLicense(kidsHex: string[], type: string): string {
  const keys = []
  return JSON.stringify({ keys, type }) // not finished: for each key ID, look up the content key. What if it is not there?
}
