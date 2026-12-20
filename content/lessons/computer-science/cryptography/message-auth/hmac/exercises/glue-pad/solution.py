# The bytes SHA-256 appends to a message of `length` bytes: 0x80, then zeros, then the length in bits as 8 bytes.
def glue_pad(length):
    zeros = (55 - length) % 64
    size = list((length * 8).to_bytes(8, "big"))
    return [0x80] + [0] * zeros + size
