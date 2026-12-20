# Read the hidden bytes: a 16-bit length n, then n bytes, all in the lowest bits.
# bits_to_bytes(bits) is written above.
def reveal(channels):
    n = 0
    for i in range(16):
        n = n * 2 + (channels[i] & 1)
    bits = [v & 1 for v in channels[16:16 + n * 8]]
    return bits_to_bytes(bits)
