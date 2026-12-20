# HMAC-SHA-256. Given to you: sha256(bytes), key_block(key) and xor_pad(block, pad).
# Inner hash: (key block XOR 0x36) then the message. Outer hash: (key block XOR 0x5c) then the inner hash.
def hmac_sha256(key, msg):
    block = key_block(key)
    inner = sha256(xor_pad(block, 0x36) + msg)
    return sha256(xor_pad(block, 0x5c) + inner)
