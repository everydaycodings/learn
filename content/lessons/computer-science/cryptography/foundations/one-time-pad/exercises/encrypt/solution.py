# Lock a message with a pad. Return None if the pad is shorter than the message.
def encrypt(message, key):
    if len(key) < len(message):
        return None
    return [m ^ k for m, k in zip(message, key)]
