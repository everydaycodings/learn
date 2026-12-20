def rotr(x, n):
    return ((x >> n) | (x << (32 - n))) & 0xFFFFFFFF


def ch(e, f, g):
    return (e & f) ^ (~e & g)


def maj(a, b, c):
    return (a & b) ^ (a & c) ^ (b & c)


def big_sigma0(x):
    return rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22)


def big_sigma1(x):
    return rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25)


def schedule(w):
    out = list(w)
    for t in range(16, 64):
        s0 = rotr(out[t - 15], 7) ^ rotr(out[t - 15], 18) ^ (out[t - 15] >> 3)
        s1 = rotr(out[t - 2], 17) ^ rotr(out[t - 2], 19) ^ (out[t - 2] >> 10)
        out.append((out[t - 16] + s0 + out[t - 7] + s1) & 0xFFFFFFFF)
    return out


def sha_round(v, k, w):
    a, b, c, d, e, f, g, h = v
    t1 = (h + big_sigma1(e) + ch(e, f, g) + k + w) & 0xFFFFFFFF
    t2 = (big_sigma0(a) + maj(a, b, c)) & 0xFFFFFFFF
    return [(t1 + t2) & 0xFFFFFFFF, a, b, c, (d + t1) & 0xFFFFFFFF, e, f, g]

K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]

def compress(H, w16):
    W = schedule(w16)
    v = list(H)
    for t in range(64):
        v = sha_round(v, K[t], W[t])
    return [(x + y) & 0xFFFFFFFF for x, y in zip(H, v)]


def pad(msg):
    zeros = (55 - len(msg)) % 64
    bits = len(msg) * 8
    return list(msg) + [0x80] + [0] * zeros + list(bits.to_bytes(8, "big"))

H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
