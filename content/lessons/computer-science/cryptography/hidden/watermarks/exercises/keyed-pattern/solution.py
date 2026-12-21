# Return n numbers, each +1 or -1, made from the key.
# Place i is +1 when the top bit of mix32(key + i * 0x9E3779B9) is 1, and -1 when it is 0.
# mix32 is written above.
def keyed_pattern(key, n):
    out = []
    for i in range(n):
        out.append(1 if mix32(key + i * 0x9E3779B9) >> 31 else -1)
    return out
