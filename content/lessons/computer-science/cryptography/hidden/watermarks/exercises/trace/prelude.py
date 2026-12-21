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


def detect(pixels, w, h, pattern):
    grain = high_pass(pixels, w, h)
    inner = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            inner.append(pattern[y * w + x])
    S = correlate(grain, inner)
    Q = correlate(grain, grain)
    return 0 if Q == 0 else round(S / Q ** 0.5, 2)
