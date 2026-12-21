// Check one login. Return the name of the first check that fails, or "ok". In order:
//   "format" (fewer than 37 bytes of authenticator data, or client data that is not a JSON object), "type" (must be webauthn.get),
//   "challenge", "origin" (exactly one of allowedOrigins), "rpIdHash" (first 32 bytes = SHA-256 of rpId), "user present" (flags bit 0),
//   "user verified" (flags bit 2), "signature" (signatureOk is false), "counter" (see below).
// Counter, bytes 33 to 36, biggest byte first: if either it or storedCounter is not 0, it must be bigger than storedCounter.
// Given to you: sha256(bytes) and utf8(text). signatureOk is the result of the signature check, done elsewhere.
function verifyAssertion(clientDataJson: string, authData: number[], signatureOk: boolean, expectedChallenge: string, allowedOrigins: string[], rpId: string, storedCounter: number): string {
  let c: any = null
  try { c = JSON.parse(clientDataJson) } catch { c = null }
  if (!c || typeof c !== "object" || Array.isArray(c) || authData.length < 37) return "format"
  if (c.type !== "webauthn.get") return "type"
  if (c.challenge !== expectedChallenge) return "challenge"
  if (!allowedOrigins.includes(c.origin)) return "origin"
  const hash = sha256(utf8(rpId))
  if (!hash.every((b, i) => authData[i] === b)) return "rpIdHash"
  if (!(authData[32] & 1)) return "user present"
  if (!(authData[32] & 4)) return "user verified"
  if (!signatureOk) return "signature"
  const counter = ((authData[33] * 256 + authData[34]) * 256 + authData[35]) * 256 + authData[36]
  if ((counter !== 0 || storedCounter !== 0) && counter <= storedCounter) return "counter"
  return "ok"
}
