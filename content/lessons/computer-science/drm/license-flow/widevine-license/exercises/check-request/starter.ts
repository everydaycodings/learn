// Return the first reason to refuse a request, or "ok". Order: certificate chain, revoked device, request signature, key ID, nonce already seen.
function checkRequest(facts: Facts, seen: string[]): string {
  if (!facts.chain) return "certificate not signed by the vendor"
  return "ok" // not finished: the other four checks, in the order of the comment
}
