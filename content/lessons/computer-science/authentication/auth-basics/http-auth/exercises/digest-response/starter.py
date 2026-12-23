# The Digest response for qop=auth with SHA-256: H(HA1:nonce:nc:cnonce:qop:HA2), where HA1 = H(user:realm:password) and HA2 = H(method:uri). sha256hex is given above.
def digest_response(user, realm, password, method, uri, nonce, nc, cnonce):
    return ""  # not finished: hash HA1 and HA2 first, then hash the six parts joined with colons
