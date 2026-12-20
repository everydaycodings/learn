# ChaCha20 encryption: XOR the message with the keystream. block(key, counter, nonce) gives 64 bytes.
def chacha_encrypt(key, counter, nonce, message):
    out = []
    for start in range(0, len(message), 64):
        # TODO: get the keystream for this block (counter goes up by one for each block)
        # TODO: XOR up to 64 message bytes with it and append them to out
        pass
    return out
