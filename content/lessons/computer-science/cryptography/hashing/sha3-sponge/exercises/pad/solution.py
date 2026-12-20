def pad(msg, rate, suffix):
    q = rate - len(msg) % rate
    if q == 1:
        return list(msg) + [suffix | 0x80]
    return list(msg) + [suffix] + [0] * (q - 2) + [0x80]
