# Seal the package
# Given to you: encapsulate(pkR, e), deriveKey(shared, enc, pkR), counterNonce(index, last), aeadSeal(key, nonce, aad, pt) and HEADER, the file name as bytes.
def seal_package(pk_r, e, chunks):
    return [0, []]  # replace this
