// Return the first reason the CDM refuses a response, or "ok". Order: answers my own request, server signature, opens, not expired.
function cdmCheck(facts: Facts): string {
  if (facts.nonce !== facts.outstanding) return "response is for a different request"
  if (!facts.signature) return "bad server signature"
  if (!facts.opens) return "license cannot be opened"
  if (facts.today > facts.lastDay) return "license expired"
  return "ok"
}
