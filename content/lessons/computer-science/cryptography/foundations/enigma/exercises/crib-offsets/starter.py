# Return the list of offsets (0 is the start of the ciphertext) where the guessed plaintext could sit: no letter of the crib may equal the ciphertext letter under it.
def crib_offsets(cipher, crib):
    found = []
    for at in range(len(cipher) - len(crib) + 1):
        found.append(at)  # not finished: when is an offset impossible?
    return found
