def sha_round(v, k, w):
    a, b, c, d, e, f, g, h = v
    t1 = (h + big_sigma1(e) + ch(e, f, g) + k + w) & 0xFFFFFFFF
    t2 = (big_sigma0(a) + maj(a, b, c)) & 0xFFFFFFFF
    return [(t1 + t2) & 0xFFFFFFFF, a, b, c, (d + t1) & 0xFFFFFFFF, e, f, g]
