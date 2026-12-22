# Given to you: zero_bits(hex) counts the zero bits at the start of a hash, and block_hash(prev, root, nonce) hashes a block.
import hashlib

def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()

def zero_bits(h):
    n = 0
    for c in h:
        v = int(c, 16)
        if v == 0:
            n += 4
        else:
            return n + 4 - v.bit_length()
    return n

def block_hash(prev, root, nonce):
    return sha(f"{prev}|{root}|{nonce}")
