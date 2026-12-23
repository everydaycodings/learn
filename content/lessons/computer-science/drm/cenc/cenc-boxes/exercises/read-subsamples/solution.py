# Read the subsample list of one senc entry (the bytes after the IV): a 2-byte count, then for each subsample a 2-byte clear size and a
# 4-byte protected size, big end first. Return a list of [clear, protected] pairs.
def read_subsamples(data):
    out = []
    n = data[0] * 256 + data[1]
    for k in range(n):
        o = 2 + 6 * k
        out.append([data[o] * 256 + data[o + 1], data[o + 2] * 2**24 + data[o + 3] * 2**16 + data[o + 4] * 256 + data[o + 5]])
    return out
