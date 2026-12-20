# ALPHABET, join_bits and split_bits are given to you.
# Encode a list of bytes as Base64 text, three bytes at a time, with = padding.
def base64_encode(data):
    out = ""
    for i in range(0, len(data), 3):
        group = data[i:i + 3]
        # join, split, look up, then keep len(group) + 1 characters and pad with =
    return out
