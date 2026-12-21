# One step of the chain
# Given to you: hmac_sha256(key, message). Keys and messages are lists of bytes (numbers 0 to 255).
def chain_step(ck):
    return [hmac_sha256(ck, [1]), hmac_sha256(ck, [2])]
