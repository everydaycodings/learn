# True when a and b are lists of the same bytes. Do not stop at the first difference.
def same_bytes(a, b):
    d = len(a) ^ len(b)
    for i in range(max(len(a), len(b))):
        d |= (a[i] if i < len(a) else 0) ^ (b[i] if i < len(b) else 0)
    return d == 0
