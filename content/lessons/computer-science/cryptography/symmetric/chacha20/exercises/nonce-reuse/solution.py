# Two messages were encrypted with the same key and nonce. You hold both ciphertexts and the start of the first message.
# Return the same number of bytes of the second message.
def recover_reused(c1, c2, known1):
    return [c1[i] ^ c2[i] ^ k for i, k in enumerate(known1)]
