# Return the key that turns this ciphertext into `wanted`. xor_messages is already defined for you.
def key_for(cipher, wanted):
    return xor_messages(cipher, wanted)
