# The Digest response for qop=auth with SHA-256: H(HA1:nonce:nc:cnonce:qop:HA2), where HA1 = H(user:realm:password) and HA2 = H(method:uri). sha256hex is given above.
def digest_response(user, realm, password, method, uri, nonce, nc, cnonce):
    ha1 = sha256hex(f"{user}:{realm}:{password}")
    ha2 = sha256hex(f"{method}:{uri}")
    return sha256hex(f"{ha1}:{nonce}:{nc}:{cnonce}:auth:{ha2}")
