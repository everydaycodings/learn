# Turn base32 text (RFC 4648: the letters A to Z, then 2 to 7) into bytes. Ignore case, spaces, dashes and = padding.
def base32_decode(text):
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
    return []  # not finished: each letter is 5 bits (its place in the alphabet); join the bits, then cut them into 8-bit bytes
