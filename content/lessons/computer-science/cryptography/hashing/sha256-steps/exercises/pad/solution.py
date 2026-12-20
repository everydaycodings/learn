def pad(msg):
    zeros = (55 - len(msg)) % 64
    bits = len(msg) * 8
    return list(msg) + [0x80] + [0] * zeros + list(bits.to_bytes(8, "big"))
