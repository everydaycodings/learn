# ChaCha20 encryption: XOR the message with the keystream. block(key, counter, nonce) gives 64 bytes.
def chacha_encrypt(key, counter, nonce, message):
    out = []
    for start in range(0, len(message), 64):
        stream = block(key, counter + start // 64, nonce)
        for i, m in enumerate(message[start:start + 64]):
            out.append(m ^ stream[i])
    return out
