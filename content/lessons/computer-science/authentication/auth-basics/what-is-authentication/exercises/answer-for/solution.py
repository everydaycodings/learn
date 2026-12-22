# Alice's answer to a challenge: HMAC of "example.com|<user>|<nonce>" under the shared secret. hmac_hex is given above.
def answer_for(secret, user, nonce):
    return hmac_hex(secret, "example.com|" + user + "|" + nonce)
