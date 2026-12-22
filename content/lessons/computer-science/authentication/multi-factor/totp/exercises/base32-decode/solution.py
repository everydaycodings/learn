# Turn base32 text (RFC 4648: the letters A to Z, then 2 to 7) into bytes. Ignore case, spaces, dashes and = padding.
def base32_decode(text):
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
    clean = "".join(ch for ch in text.upper() if ch not in " =-")
    bits = "".join(format(alphabet.index(ch), "05b") for ch in clean)
    return [int(bits[i:i + 8], 2) for i in range(0, len(bits) - 7, 8)]
