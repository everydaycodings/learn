# Return the first reason the CDM refuses a response, or "ok". Order: answers my own request, server signature, opens, not expired.
def cdm_check(facts):
    if facts["nonce"] != facts["outstanding"]:
        return "response is for a different request"
    if not facts["signature"]:
        return "bad server signature"
    if not facts["opens"]:
        return "license cannot be opened"
    if facts["today"] > facts["lastDay"]:
        return "license expired"
    return "ok"
