# The answer of a resource server to a request that needs one scope: [status, WWW-Authenticate value or None]. token is None when no Authorization header came. TOKENS is given above (RFC 6750 sections 3 and 3.1).
def bearer_reply(token, need):
    realm = 'Bearer realm="example.com"'
    if token is None:
        return [401, realm]
    if token not in TOKENS:
        return [401, realm + ', error="invalid_token"']
    if need not in TOKENS[token].split(" "):
        return [403, realm + ', error="insufficient_scope", scope="' + need + '"']
    return [200, None]
