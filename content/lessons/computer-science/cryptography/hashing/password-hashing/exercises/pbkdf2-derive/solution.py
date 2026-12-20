# PBKDF2-HMAC-SHA-256 as hex. block, utf8, from_hex and to_hex are given above.
def derive(password, salt_hex, iterations, length):
    key = utf8(password)
    salt = from_hex(salt_hex)
    out = []
    index = 1
    while len(out) < length:
        out += block(key, salt, iterations, index)
        index += 1
    return to_hex(out[:length])
