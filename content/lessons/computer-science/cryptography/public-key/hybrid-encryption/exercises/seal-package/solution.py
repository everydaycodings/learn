# Seal the package
# Given to you: encapsulate(pkR, e), deriveKey(shared, enc, pkR), counterNonce(index, last), aeadSeal(key, nonce, aad, pt) and HEADER, the file name as bytes.
def seal_package(pk_r, e, chunks):
    enc, shared = encapsulate(pk_r, e)
    key = derive_key(shared, enc, pk_r)
    sealed = [aead_seal(key, counter_nonce(i, i == len(chunks) - 1), HEADER, c) for i, c in enumerate(chunks)]
    return [enc, sealed]
