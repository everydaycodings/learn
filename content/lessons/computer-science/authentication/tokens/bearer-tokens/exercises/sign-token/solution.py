# Make a signed access token: base64url(header).base64url(payload).base64url(HMAC-SHA-256 of those two joined by a dot).
# Given to you: to_bytes(text), b64url(data) and hmac_sha256(key_bytes, message_bytes), which all work on lists of numbers 0 to 255.
def sign_token(payload, key):
    text = b64url(to_bytes('{"alg":"HS256","typ":"JWT"}')) + "." + b64url(to_bytes(payload))
    return text + "." + b64url(hmac_sha256(to_bytes(key), to_bytes(text)))
