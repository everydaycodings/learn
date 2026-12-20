# Build the 16 starting words of one ChaCha20 block from a 32-byte key, a block counter and a 12-byte nonce.
def chacha_state(key, counter, nonce):
    def le(b, i):
        return b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)

    state = [0x61707865, 0x3320646E, 0x79622D32, 0x6B206574]  # the four constants
    for i in range(8):
        state.append(le(key, 4 * i))
    state.append(counter)
    for i in range(3):
        state.append(le(nonce, 4 * i))
    return state
