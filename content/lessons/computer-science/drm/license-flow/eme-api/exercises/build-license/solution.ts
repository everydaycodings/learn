// Build the Clear Key license for these key IDs (hex) and session type: a JWK Set text with kty, k and kid for each key, then type. If any key ID is unknown, return "unknown-kid".
function buildLicense(kidsHex: string[], type: string): string {
  const keys = []
  for (const kid of kidsHex) {
    if (!(kid in KEYS)) return "unknown-kid"
    keys.push({ kty: "oct", k: b64urlOfHex(KEYS[kid]), kid: b64urlOfHex(kid) })
  }
  return JSON.stringify({ keys, type })
}
