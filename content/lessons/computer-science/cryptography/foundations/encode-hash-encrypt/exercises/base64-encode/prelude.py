ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

def join_bits(chunk):
    padded = chunk + [0] * (3 - len(chunk))
    return (padded[0] << 16) | (padded[1] << 8) | padded[2]


def split_bits(n):
    return [(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63]
