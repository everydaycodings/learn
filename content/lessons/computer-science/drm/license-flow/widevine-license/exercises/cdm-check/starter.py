# Return the first reason the CDM refuses a response, or "ok". Order: answers my own request, server signature, opens, not expired.
def cdm_check(facts):
    if facts["nonce"] != facts["outstanding"]:
        return "response is for a different request"
    return "ok"  # not finished: the other three checks, in the order of the comment
