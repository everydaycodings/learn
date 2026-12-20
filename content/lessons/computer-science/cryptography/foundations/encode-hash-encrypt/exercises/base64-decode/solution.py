# ALPHABET is given to you. Decode Base64 text into a list of bytes.
# Return None, never a guess, when the text could not have come from an encoder:
#  - its length is not a multiple of 4
#  - a character is not in ALPHABET
#  - an = appears anywhere except as the last one or two characters
#  - the bits that are thrown away are not all zero
def base64_decode(text):
    if len(text) % 4 != 0:
        return None
    pads = 2 if text.endswith("==") else 1 if text.endswith("=") else 0
    body = text[:len(text) - pads]
    out = []
    for i in range(0, len(body), 4):
        group = [ALPHABET.find(c) for c in body[i:i + 4]]
        if -1 in group:
            return None  # also catches an = in the middle
        n = 0
        for k, v in enumerate(group):
            n |= v << (18 - 6 * k)
        count = len(group) * 6 // 8
        if n & ((1 << (24 - 8 * count)) - 1):
            return None
        out += [(n >> 16) & 255, (n >> 8) & 255, n & 255][:count]
    return out
