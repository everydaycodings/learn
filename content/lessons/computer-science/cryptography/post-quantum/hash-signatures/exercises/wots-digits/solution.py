# bits is the digest (0s and 1s), w the chain length (4 or 16), len2 the number of checksum digits.
# Return the digest as base-w digits, followed by the checksum digits.
def wots_digits(bits, w, len2):
    lg = w.bit_length() - 1
    digits = [int("".join(map(str, bits[i:i + lg])), 2) for i in range(0, len(bits), lg)]
    total = sum(w - 1 - d for d in digits)
    check = []
    for _ in range(len2):
        check.insert(0, total % w)
        total //= w
    return digits + check
