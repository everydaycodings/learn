# PBKDF2-HMAC-SHA-256 as hex. block, utf8, from_hex and to_hex are given above.
def derive(password, salt_hex, iterations, length):
    key = utf8(password)
    salt = from_hex(salt_hex)
    out = []
    # replace this: collect blocks 1, 2, 3 ... until there are enough bytes
    return to_hex(out)
