# Return the first reason to refuse a request, or "ok". Order: certificate chain, revoked device, request signature, key ID, nonce already seen.
def check_request(facts, seen):
    if not facts["chain"]:
        return "certificate not signed by the vendor"
    if facts["id"] in REVOKED:
        return "device revoked"
    if not facts["signature"]:
        return "bad request signature"
    if not facts["keyKnown"]:
        return "unknown key ID"
    if facts["nonce"] in seen:
        return "nonce already used"
    return "ok"
