# Return the first reason to refuse a request, or "ok". Order: certificate chain, revoked device, request signature, key ID, nonce already seen.
def check_request(facts, seen):
    if not facts["chain"]:
        return "certificate not signed by the vendor"
    return "ok"  # not finished: the other four checks, in the order of the comment
