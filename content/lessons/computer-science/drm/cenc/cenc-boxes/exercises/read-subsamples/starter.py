# Read the subsample list of one senc entry (the bytes after the IV): a 2-byte count, then for each subsample a 2-byte clear size and a
# 4-byte protected size, big end first. Return a list of [clear, protected] pairs.
def read_subsamples(data):
    out = []
    n = data[0] * 256 + data[1]
    for k in range(n):
        pass  # not finished: where does subsample k start, and how many bytes are the clear size and the protected size?
    return out
