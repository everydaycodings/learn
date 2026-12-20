# The response of a Schnorr signature: s = k + e * d on a clock of 19.
# k is the secret nonce, e the challenge and d the private key.
def response(k, e, d):
    return (k + e * d) % 19
