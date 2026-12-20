# HKDF-Extract. Given to you: hmac_sha256(key, message), which returns 32 bytes.
# The salt is the HMAC key and the secret is the message. With no salt, use 32 zero bytes.
def extract(salt, secret):
    key = salt if salt else [0] * 32
    return hmac_sha256(key, secret)
