# A key that knows its capsule
# Given to you: hkdf(secret, salt, info, length), utf8(text) and the list LABEL, which is utf8("toy-hybrid v1").
def derive_key(shared, enc, pk_r):
    return hkdf([shared], [], LABEL + [enc, pk_r], 16)
