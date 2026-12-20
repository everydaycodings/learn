# Two ECDSA signatures (r, s1) and (r, s2) of hashes z1 and z2 used the same nonce. Return the private key d, on the clock of 19.
# inverse(a) is given and accepts any whole number.
def recover_key(r, z1, s1, z2, s2):
    k = (z1 - z2) * inverse(s1 - s2) % N
    return (s1 * k - z1) * inverse(r) % N
