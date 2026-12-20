# SHA3-256 from scratch, following FIPS 202. Python 3, nothing to install.
MASK = (1 << 64) - 1  # a lane is 64 bits

# @step constants
RHO = [  # @note How far rho turns each lane, in bits. Lane (x, y) is at index x + 5y.
     0,  1, 62, 28, 27,
    36, 44,  6, 55, 20,
     3, 10, 43, 25, 39,
    41, 45, 15, 21,  8,
    18,  2, 61, 56, 14,
]
RC = [  # @note One round constant per round. Iota XORs it into lane 0, so no two rounds are the same.
    0x0000000000000001, 0x0000000000008082, 0x800000000000808A, 0x8000000080008000,
    0x000000000000808B, 0x0000000080000001, 0x8000000080008081, 0x8000000000008009,
    0x000000000000008A, 0x0000000000000088, 0x0000000080008009, 0x000000008000000A,
    0x000000008000808B, 0x800000000000008B, 0x8000000000008089, 0x8000000000008003,
    0x8000000000008002, 0x8000000000000080, 0x000000000000800A, 0x800000008000000A,
    0x8000000080008081, 0x8000000000008080, 0x0000000080000001, 0x8000000080008008,
]
# @end


# @step rotl
def rotl(x, n):
    return ((x << n) | (x >> (64 - n))) & MASK  # @note Turn a 64-bit lane left by n places. Bits that fall off the left come back on the right.
# @end


# @step theta
def theta(a):
    c = [a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20] for x in range(5)]  # @note The parity of each column: five lanes XORed together.
    d = [c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1) for x in range(5)]  # @note Each column gets the parity of its left neighbour and its right neighbour turned by one bit.
    return [a[i] ^ d[i % 5] for i in range(25)]  # @note XOR that into every lane of the column. This is the main spreading step.
# @end


# @step rho_pi
def rho_pi(a):
    b = [0] * 25
    for x in range(5):
        for y in range(5):
            b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(a[x + 5 * y], RHO[x + 5 * y])  # @note Rho turns the lane, pi moves it to a new place: (x, y) goes to (y, 2x + 3y).
    return b
# @end


# @step chi
def chi(b):
    a = [0] * 25
    for y in range(5):
        for x in range(5):
            a[x + 5 * y] = b[x + 5 * y] ^ (~b[(x + 1) % 5 + 5 * y] & b[(x + 2) % 5 + 5 * y]) & MASK  # @note The only step that is not a plain XOR: a lane is changed by an AND of its two right neighbours in the row.
    return a
# @end


# @step iota
def iota(a, rnd):
    a[0] ^= RC[rnd]  # @note A fixed constant into one lane, different every round.
    return a
# @end


# @step permute
def keccak_f(a):
    for rnd in range(24):  # @note Twenty-four rounds of the same five steps.
        a = iota(chi(rho_pi(theta(a))), rnd)
    return a
# @end


# @step sponge
def pad(msg, rate, suffix):
    q = rate - len(msg) % rate  # @note Bytes left in the last block, at least 1.
    if q == 1:
        return list(msg) + [suffix | 0x80]  # @note One byte left: the domain bits and the final 1 bit share it (0x86 for SHA3-256).
    return list(msg) + [suffix] + [0] * (q - 2) + [0x80]  # @note The domain bits, zeros, then a last 1 bit.


def sponge(msg, rate, suffix, out_len):
    a = [0] * 25  # @note 1600 bits, all zero. Only the first `rate` bytes ever meet the message.
    p = pad(msg, rate, suffix)
    for off in range(0, len(p), rate):
        for i, byte in enumerate(p[off:off + rate]):
            a[i // 8] ^= byte << (8 * (i % 8))  # @note Soak: XOR the block into the first `rate` bytes of the state, lane by lane, least significant byte first.
        a = keccak_f(a)  # @note Stir the whole state, including the part the message never touched.
    out = b"".join(l.to_bytes(8, "little") for l in a)[:rate]  # @note Squeeze: read bytes from the same first `rate` bytes. The rest stays hidden.
    return out[:out_len].hex()  # @note 32 bytes is less than one block, so one squeeze is enough.
# @end


def sha3_256(msg):
    return sponge(msg, 136, 0x06, 32)  # @note Rate 136 bytes = 1088 bits, so the capacity is 512 bits. The domain byte 0x06 marks SHA-3.


print("abc         :", sha3_256(b"abc"))
print("empty       :", sha3_256(b""))
print("200 letters :", sha3_256(b"a" * 200))
print("keccak-256  :", sponge(b"abc", 136, 0x01, 32))
