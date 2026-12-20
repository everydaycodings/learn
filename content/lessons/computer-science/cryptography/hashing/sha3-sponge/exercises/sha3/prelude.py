MASK = (1 << 64) - 1
def lane(h): return int(h, 16)  # a lane arrives as 16 hex characters
def hexlane(v): return format(v, "016x")  # and goes back as 16 hex characters
def rotl64(x, n): return ((x << n) | (x >> (64 - n))) & MASK  # turn a lane left by n bits
RHO = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14]  # turn amounts, lane (x, y) at index x + 5y
RC = [
    0x0000000000000001, 0x0000000000008082, 0x800000000000808A, 0x8000000080008000, 0x000000000000808B, 0x0000000080000001,
    0x8000000080008081, 0x8000000000008009, 0x000000000000008A, 0x0000000000000088, 0x0000000080008009, 0x000000008000000A,
    0x000000008000808B, 0x800000000000008B, 0x8000000000008089, 0x8000000000008003, 0x8000000000008002, 0x8000000000000080,
    0x000000000000800A, 0x800000008000000A, 0x8000000080008081, 0x8000000000008080, 0x0000000080000001, 0x8000000080008008,
]  # one constant per round
def theta(state):
    a = [lane(h) for h in state]
    c = [a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20] for x in range(5)]
    d = [c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1) for x in range(5)]
    return [hexlane(a[i] ^ d[i % 5]) for i in range(25)]
def rho_pi(state):
    a = [lane(h) for h in state]
    b = [0] * 25
    for x in range(5):
        for y in range(5):
            b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(a[x + 5 * y], RHO[x + 5 * y])
    return [hexlane(v) for v in b]
def chi(state):
    b = [lane(h) for h in state]
    out = []
    for i in range(25):
        row, x = i - i % 5, i % 5
        out.append(hexlane(b[i] ^ (~b[row + (x + 1) % 5] & MASK & b[row + (x + 2) % 5])))
    return out
def keccak_round(state, ir):
    s = chi(rho_pi(theta(state)))
    return [hexlane(lane(h) ^ RC[ir]) if i == 0 else h for i, h in enumerate(s)]
def keccak_f(a):
    for ir in range(24):
        a = [lane(h) for h in keccak_round([hexlane(v) for v in a], ir)]
    return a
def pad(msg, rate, suffix):
    q = rate - len(msg) % rate
    if q == 1:
        return list(msg) + [suffix | 0x80]
    return list(msg) + [suffix] + [0] * (q - 2) + [0x80]
