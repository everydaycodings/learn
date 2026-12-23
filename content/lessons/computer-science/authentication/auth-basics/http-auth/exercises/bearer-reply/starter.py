# The answer of a resource server to a request that needs one scope: [status, WWW-Authenticate value or None]. token is None when no Authorization header came. TOKENS is given above (RFC 6750 sections 3 and 3.1).
def bearer_reply(token, need):
    return [200, None]  # not finished: three failures (no token, unknown token, token without the scope) each have a status and a challenge
