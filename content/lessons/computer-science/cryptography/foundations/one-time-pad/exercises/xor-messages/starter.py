# Lock (or unlock) a message: result[i] is message[i] XOR key[i]. Both lists have the same length.
def xor_messages(message, key):
    return [0 for m, k in zip(message, key)]  # replace the 0
