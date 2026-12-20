# Return the hidden bit: 0 if what is left is near 0 on the clock, 1 if it is far from 0.
def decrypt_bit(u, v, s, q):
    d = (v - dot_mod(u, s, q)) % q
    return 1 if min(d, q - d) > q // 4 else 0
