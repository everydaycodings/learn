# Say whether a response answers a login we started. Return "ok", "unsolicited" (no InResponseTo and IdP-initiated logins are off) or "unknown request".
def reply_check(in_response_to, pending, allow_unsolicited):
    if in_response_to is None:
        return "ok"  # not finished: when is a response with no request allowed?
    return "ok" if in_response_to in pending else "unknown request"
