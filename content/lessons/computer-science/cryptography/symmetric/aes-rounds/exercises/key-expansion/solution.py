# Turn the 16-byte key into 11 round keys of 16 bytes.
# Work in 4-byte words: 44 of them, and every 4 words make one round key.
def key_expansion(key):
    words = [key[4 * i:4 * i + 4] for i in range(4)]  # the key itself is words 0 to 3
    rcon = 1  # the round constant
    for i in range(4, 44):
        word = list(words[i - 1])
        if i % 4 == 0:
            word = word[1:] + word[:1]
            word = [SBOX[b] for b in word]
            word[0] ^= rcon
            rcon = xtime(rcon)
        words.append([a ^ b for a, b in zip(words[i - 4], word)])
    return [sum(words[4 * r:4 * r + 4], []) for r in range(11)]
