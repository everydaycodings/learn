# Turn the 16-byte key into 11 round keys of 16 bytes.
# Work in 4-byte words: 44 of them, and every 4 words make one round key.
def key_expansion(key):
    words = [key[4 * i:4 * i + 4] for i in range(4)]  # the key itself is words 0 to 3
    rcon = 1  # the round constant
    for i in range(4, 44):
        word = list(words[i - 1])
        if i % 4 == 0:
            # TODO: rotate word one byte left, push each byte through SBOX,
            # XOR rcon into word[0], then double rcon with xtime.
            pass
        # TODO: words[i - 4] XOR word, byte by byte, goes on the end of words.
    return [sum(words[4 * r:4 * r + 4], []) for r in range(11)]  # 4 words per round key
