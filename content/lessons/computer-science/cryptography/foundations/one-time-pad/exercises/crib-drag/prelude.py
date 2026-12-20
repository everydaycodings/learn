def xor_messages(message, key):
    return [m ^ k for m, k in zip(message, key)]
