# From the earlier exercises.
def correlate(a, b):
    total = 0
    for i in range(len(a)):
        total += a[i] * b[i]
    return total


def high_pass(px, w, h):
    out = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            i = y * w + x
            out.append(4 * px[i] - px[i - 1] - px[i + 1] - px[i - w] - px[i + w])
    return out
