# The request is hex text. Its layout is key ID (16 bytes), nonce (16 bytes), certificate, signature. Return the nonce as hex.
def nonce_of(request_hex):
    return request_hex[32:64]
