# ChaCha20 written out in full, following RFC 8439. Standard library only.
MASK = 0xFFFFFFFF  # keeps every number at 32 bits

# @step rotate
def rotl(x, n):
    return ((x << n) | (x >> (32 - n))) & MASK  # @note Shift left n places, then bring the bits that fell off the left end back in on the right.
# @end

# @step quarter
def quarter_round(s, a, b, c, d):  # @note Mixes four of the sixteen state words, in place. a, b, c and d are positions in the list.
    s[a] = (s[a] + s[b]) & MASK  # @note Add, and wrap at 32 bits.
    s[d] = rotl(s[d] ^ s[a], 16)  # @note XOR the sum into d, then rotate d left by 16.
    s[c] = (s[c] + s[d]) & MASK
    s[b] = rotl(s[b] ^ s[c], 12)
    s[a] = (s[a] + s[b]) & MASK
    s[d] = rotl(s[d] ^ s[a], 8)
    s[c] = (s[c] + s[d]) & MASK
    s[b] = rotl(s[b] ^ s[c], 7)  # @note Four lines, three operations each: twelve in all. The rotations are 16, 12, 8 and 7.
# @end

# @step state
def le32(b, i):  # @note Little-endian: the first byte is the lowest part of the word, the fourth is the highest.
    return b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)

def make_state(key, counter, nonce):
    s = [0x61707865, 0x3320646E, 0x79622D32, 0x6B206574]  # @note Row 0: four fixed constants. They spell "expand 32-byte k" in ASCII.
    s += [le32(key, 4 * i) for i in range(8)]  # @note Rows 1 and 2: the 32-byte key as eight words.
    s.append(counter)  # @note Word 12: the block counter, which goes up by one for each 64 bytes of message.
    s += [le32(nonce, 4 * i) for i in range(3)]  # @note Words 13 to 15: the 12-byte nonce as three words.
    return s
# @end

COLUMNS = [(0, 4, 8, 12), (1, 5, 9, 13), (2, 6, 10, 14), (3, 7, 11, 15)]
DIAGONALS = [(0, 5, 10, 15), (1, 6, 11, 12), (2, 7, 8, 13), (3, 4, 9, 14)]

def block(key, counter, nonce):
    start = make_state(key, counter, nonce)
    x = list(start)
    # @step rounds
    for _ in range(10):  # @note Ten double rounds are twenty rounds.
        for a, b, c, d in COLUMNS:  # @note A column round: one quarter-round down each of the four columns.
            quarter_round(x, a, b, c, d)
        for a, b, c, d in DIAGONALS:  # @note A diagonal round: the same quarter-round along four diagonals, so columns get mixed with each other.
            quarter_round(x, a, b, c, d)
    # @end
    # @step add
    x = [(w + s) & MASK for w, s in zip(x, start)]  # @note Add the starting state back in, word by word. Without this the rounds could be run backwards from the output.
    # @end
    # @step serialize
    out = []
    for w in x:
        out += [w & 255, (w >> 8) & 255, (w >> 16) & 255, (w >> 24) & 255]  # @note Each word becomes four bytes, lowest byte first.
    return out  # @note 64 bytes of keystream.
    # @end

# @step encrypt
def chacha20(key, counter, nonce, data):
    out = []
    for i in range(0, len(data), 64):  # @note The message is cut into pieces of 64 bytes.
        stream = block(key, counter + i // 64, nonce)  # @note A new counter value for each piece gives a new block of keystream.
        out += [d ^ k for d, k in zip(data[i:i + 64], stream)]  # @note XOR hides the message. XOR with the same keystream again gives it back.
    return out
# @end

# @step run
hexs = lambda b: bytes(b).hex()
key = list(range(32))
q = [0x11111111, 0x01020304, 0x9B8D6F43, 0x01234567]
quarter_round(q, 0, 1, 2, 3)
print("quarter-round:", " ".join("%08x" % w for w in q))
nonce = bytes.fromhex("000000000000004a00000000")
print("block 1:", hexs(block(key, 1, nonce)))
message = list(b"Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.")
sealed = chacha20(key, 1, nonce, message)
print("ciphertext:", hexs(sealed))
print("decrypted:", bytes(chacha20(key, 1, nonce, sealed)).decode())
# @end
