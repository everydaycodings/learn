# Two messages were encrypted with the same key and nonce. You hold both ciphertexts and the start of the first message.
# Return the same number of bytes of the second message.
def recover_reused(c1, c2, known1):
    return [0 for i, k in enumerate(known1)]  # replace the 0
