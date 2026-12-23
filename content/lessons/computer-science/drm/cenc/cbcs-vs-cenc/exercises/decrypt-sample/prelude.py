# Given to you: cbc_decrypt, encrypted_runs and decrypt_subsample from the last exercises, and:
# Given to you: decrypt_block(block) undoes a toy cipher on one 16-byte block (it is not AES, but any fixed 16-byte-to-16-byte
# function is enough to see how the chain works), and xor(a, b) XORs two lists of bytes.
TOY = [(i * 37 + 11) % 256 for i in range(16)]


def decrypt_block(block):
    return [(c - TOY[i]) % 256 for i, c in enumerate(block)]


def xor(a, b):
    return [x ^ y for x, y in zip(a, b)]


def cbc_decrypt(data, iv):
    out, prev = [], iv
    for i in range(0, len(data) - 15, 16):
        block = data[i:i + 16]
        out += xor(decrypt_block(block), prev)
        prev = block
    return out


def encrypted_runs(size, crypt, skip):
    blocks = size // 16
    if skip == 0:
        return [[0, blocks * 16]] if blocks else []
    return [[b * 16, min(b + crypt, blocks) * 16] for b in range(0, blocks, crypt + skip)]


def decrypt_subsample(data, crypt, skip, iv):
    runs = encrypted_runs(len(data), crypt, skip)
    joined = [x for a, b in runs for x in data[a:b]]
    plain = cbc_decrypt(joined, iv)
    out, used = list(data), 0
    for a, b in runs:
        for i in range(a, b):
            out[i] = plain[used]
            used += 1
    return out
