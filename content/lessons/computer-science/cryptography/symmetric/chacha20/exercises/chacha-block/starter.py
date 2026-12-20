# ChaCha20 block: 20 rounds on the 16 state words, add the starting state, write 64 bytes.
# quarter_round(a, b, c, d) is written for you and returns the four new words.
def chacha_block(state):
    x = list(state)
    for _ in range(10):
        # column round
        for a, b, c, d in [(0, 4, 8, 12), (1, 5, 9, 13), (2, 6, 10, 14), (3, 7, 11, 15)]:
            x[a], x[b], x[c], x[d] = quarter_round(x[a], x[b], x[c], x[d])
        # TODO: the diagonal round, on (0,5,10,15) (1,6,11,12) (2,7,8,13) (3,4,9,14)
    # TODO: add state[i] to x[i], wrapping at 32 bits
    # TODO: write every word as 4 bytes, lowest byte first
    return []
