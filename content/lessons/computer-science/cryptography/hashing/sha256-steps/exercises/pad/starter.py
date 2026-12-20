# Pad a message to a multiple of 64 bytes: the message, a byte 0x80, zero bytes, then the length in bits as 8 bytes (big-endian).
def pad(msg):
    zeros = 0  # how many zero bytes? The total must reach a multiple of 64
    bits = len(msg)  # the length field counts BITS
    return list(msg) + [0] * zeros + list(bits.to_bytes(8, "big"))  # the 0x80 byte is missing
