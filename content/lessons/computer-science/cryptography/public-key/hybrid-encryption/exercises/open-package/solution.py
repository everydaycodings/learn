# Open the package, or nothing
# Given to you: decapsulate(enc, sk), deriveKey(shared, enc, pkR), counterNonce(index, last), aeadOpen(key, nonce, aad, blob) and HEADER.
def open_package(sk, pk_r, enc, sealed):
    shared = decapsulate(enc, sk)
    if shared is None or not sealed:
        return None
    key = derive_key(shared, enc, pk_r)
    out = []
    for i, blob in enumerate(sealed):
        pt = aead_open(key, counter_nonce(i, i == len(sealed) - 1), HEADER, blob)
        if pt is None:
            return None
        out.append(pt)
    return out
