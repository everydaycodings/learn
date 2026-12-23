// Return the first reason to refuse a request, or "ok". Order: certificate chain, revoked device, request signature, key ID, nonce already seen.
function checkRequest(facts: Facts, seen: string[]): string {
  if (!facts.chain) return "certificate not signed by the vendor"
  if (REVOKED.includes(facts.id)) return "device revoked"
  if (!facts.signature) return "bad request signature"
  if (!facts.keyKnown) return "unknown key ID"
  if (seen.includes(facts.nonce)) return "nonce already used"
  return "ok"
}
