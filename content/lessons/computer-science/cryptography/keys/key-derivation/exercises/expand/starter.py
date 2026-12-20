# HKDF-Expand. Given to you: hmac_sha256(key, message). Block i is HMAC(prk, previous block + info + [i]), with i counting 1, 2, 3 and the first previous block empty.
# Join the blocks and keep the first `length` bytes.
def expand(prk, info, length):
    return hmac_sha256(prk, info)  # replace this
