# ALPHABET, join_bits and split_bits are given to you.
# Encode a list of bytes as Base64 text, three bytes at a time, with = padding.
def base64_encode(data):
    out = ""
    for i in range(0, len(data), 3):
        group = data[i:i + 3]
        chars = [ALPHABET[s] for s in split_bits(join_bits(group))]
        kept = len(group) + 1
        out += "".join(chars[:kept]) + "=" * (4 - kept)
    return out
