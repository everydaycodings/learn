# Block 1 of PBKDF2-HMAC-SHA-256, as hex. hmac_sha256, utf8, from_hex and to_hex are given above.
def pbkdf2_block(password, salt_hex, iterations):
    key = utf8(password)
    salt = from_hex(salt_hex)
    u = hmac_sha256(key, salt + [0, 0, 0, 1])  # U1
    t = u
    for _ in range(iterations - 1):
        u = hmac_sha256(key, u)
        t = [a ^ b for a, b in zip(t, u)]
    return to_hex(t)
