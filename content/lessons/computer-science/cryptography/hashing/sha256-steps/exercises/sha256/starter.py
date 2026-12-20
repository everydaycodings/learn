# pad, compress and H0 (the eight start words) are written above. Return 32 bytes.
def sha256(msg):
    padded = pad(msg)
    H = list(H0)
    # TODO: for each 64-byte block of padded, make 16 words (biggest byte first) and set H = compress(H, words)
    # TODO: turn the 8 words of H into 32 bytes, biggest byte first
    return []
