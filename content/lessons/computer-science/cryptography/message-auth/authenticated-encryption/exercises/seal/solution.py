# Encrypt-then-MAC. Given to you: ctr(data, nonce) (AES-128 counter mode), mac_of(bytes) (HMAC-SHA-256 with the MAC key)
# and mac_input(header, nonce, ct) from the last exercise.
# Return the ciphertext followed by the 32-byte tag, as one list.
def seal_etm(header, nonce, plaintext):
    ct = ctr(plaintext, nonce)
    tag = mac_of(mac_input(header, nonce, ct))
    return ct + tag
