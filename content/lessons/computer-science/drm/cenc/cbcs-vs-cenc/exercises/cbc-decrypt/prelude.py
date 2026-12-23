# Given to you: decrypt_block(block) undoes a toy cipher on one 16-byte block (it is not AES, but any fixed 16-byte-to-16-byte
# function is enough to see how the chain works), and xor(a, b) XORs two lists of bytes.
TOY = [(i * 37 + 11) % 256 for i in range(16)]


def decrypt_block(block):
    return [(c - TOY[i]) % 256 for i, c in enumerate(block)]


def xor(a, b):
    return [x ^ y for x, y in zip(a, b)]
