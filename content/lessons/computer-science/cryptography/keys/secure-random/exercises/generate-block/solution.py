# One block of HMAC-DRBG output, then the replaced state. key and v are hex text of 32 bytes each.
# Given to you: hmac_bytes(key, data), to_hex(bytes) and from_hex(hex).
# Return [output, new_key, new_v] as hex text.
def generate_block(key, v):
    k = from_hex(key)
    out = hmac_bytes(k, from_hex(v))
    new_key = hmac_bytes(k, out + [0x00])
    new_v = hmac_bytes(new_key, out)
    return [to_hex(out), to_hex(new_key), to_hex(new_v)]
