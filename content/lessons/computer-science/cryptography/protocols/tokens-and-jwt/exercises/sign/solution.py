# Make a signed token from a header (JSON text), a payload (JSON text) and a key (text): header.payload.signature.
# The first two parts are the base64url of the texts. The signature is the HMAC-SHA-256 of "first.second", written as base64url too.
# Given to you: utf8(text), base64url(data) and hmac_sha256(key, message), all on lists of bytes.
def sign_token(header, payload, key):
    signing_input = base64url(utf8(header)) + "." + base64url(utf8(payload))
    signature = hmac_sha256(utf8(key), utf8(signing_input))
    return signing_input + "." + base64url(signature)
