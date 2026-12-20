# Return sha256(salt, then password) as hex text.
# salt is a list of bytes, password is text. sha256, utf8 and to_hex are given above.
def salted_hash(salt, password):
    return to_hex(sha256(salt + utf8(password)))
