# Two ECDSA signatures (r, s1) and (r, s2) of hashes z1 and z2 used the same nonce. Return the private key d, on the clock of 19.
# inverse(a) is given and accepts any whole number.
def recover_key(r, z1, s1, z2, s2):
    # 1. the nonce: k = (z1 - z2) / (s1 - s2)
    # 2. the key: d = (s1 * k - z1) / r
    return 0
