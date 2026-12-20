# Lock a message with a pad. Return None if the pad is shorter than the message.
def encrypt(message, key):
    return [0 for m, k in zip(message, key)]  # replace the 0, and add the check
