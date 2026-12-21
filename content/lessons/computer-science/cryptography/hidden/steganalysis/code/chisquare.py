# The pairs-of-values test (Westfeld and Pfitzmann) on the lesson's picture. Standard library only.
import math

W, H = 48, 32
MESSAGE = b"MEET AT 6"

def lcg(s):
    return (s * 1664525 + 1013904223) & 0xFFFFFFFF  # @note The same small generator as the picture lesson, 32 bits wide.

# @step picture
def make_picture(noise):
    px, s = [], 12345
    for y in range(H):
        for x in range(W):
            s = lcg(s)
            n = (s >> 24) & noise  # @note Camera noise. 3 is the lesson's picture; 1 is a quieter sensor.
            r, g, b = 70 + 3 * y, 120 + 2 * y, 200 + y
            if (x - 36) ** 2 + (y - 8) ** 2 <= 25:
                r, g, b = 240, 200, 70
            tri = abs((x * 2) % 16 - 8)
            if y >= 20 + (tri >> 1):
                r, g, b = 50 + 2 * y - 40, 120 + (tri << 2), 60
            px += [r + n, g + n, b + n]
    return px
# @end

# @step hide
def random_bits(n, seed):
    out, s = [], seed
    for _ in range(n):
        s = lcg(s)
        out.append((s >> 20) & 1)  # @note Coin flips, as an encrypted message looks.
    return out

def message_bits():
    data = [0, len(MESSAGE)] + list(MESSAGE)  # @note Two length bytes, then the letters: 88 bits, as in the picture lesson.
    return [(b >> (7 - i)) & 1 for b in data for i in range(8)]

def replace_bits(px, bits):
    out = list(px)
    for i, bit in enumerate(bits):
        out[i] = (out[i] & 254) | bit  # @note Hiding by replacement: the last bit becomes the message bit.
    return out
# @end

# @step histogram
def histogram(px, start, end):
    h = [0] * 256
    for v in px[start:end]:
        h[v] += 1  # @note How many times each value from 0 to 255 occurs in the part we look at.
    return h
# @end

# @step tail
def ln_gamma(z):
    c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
         -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]
    a, t = c[0], z - 1 + 7.5
    for i in range(1, 9):
        a += c[i] / (z - 1 + i)
    return 0.5 * math.log(2 * math.pi) + (z - 0.5) * math.log(t) - t + math.log(a)  # @note A standard approximation of the logarithm of the gamma function.

def chi_square_tail(x, df):
    a, x = df / 2, x / 2  # @note The chance that a chi-square number with df degrees of freedom is at least x: an incomplete gamma function.
    if x <= 0:
        return 1.0
    if x < a + 1:
        ap, total = a, 1 / a
        delta = total
        for _ in range(1000):
            if abs(delta) <= abs(total) * 1e-15:
                break
            ap += 1
            delta *= x / ap
            total += delta
        return 1 - total * math.exp(-x + a * math.log(x) - ln_gamma(a))
    b, c = x + 1 - a, 1e300
    d = 1 / b
    h = d
    for i in range(1, 1000):
        an = -i * (i - a)
        b += 2
        d = an * d + b
        if abs(d) < 1e-300:
            d = 1e-300
        c = b + an / c
        if abs(c) < 1e-300:
            c = 1e-300
        d = 1 / d
        delta = d * c
        h *= delta
        if abs(delta - 1) < 1e-15:
            break
    return math.exp(-x + a * math.log(x) - ln_gamma(a)) * h
# @end

# @step test
def pairs_test(px, start, end):
    h = histogram(px, start, end)
    chi2, bins = 0.0, 0
    for k in range(128):
        e = (h[2 * k] + h[2 * k + 1]) / 2  # @note Values 2k and 2k+1 are a pair. If hiding rewrote the last bits, both counts sit near their mean e.
        if e < 4:
            continue  # @note A pair that hardly occurs says nothing, so it is left out.
        chi2 += (h[2 * k] - e) ** 2 / e  # @note How far the first count of the pair is from the mean, squared, divided by the mean.
        bins += 1
    if bins < 2:
        return chi2, bins - 1, None
    return chi2, bins - 1, chi_square_tail(chi2, bins - 1)  # @note p near 1: the pairs are as equal as hiding leaves them. Near 0: clearly unequal.
# @end

def report(name, what, px, start, end):
    chi2, df, p = pairs_test(px, start, end)
    print(f"{name:<8}{what:<30}chi2 {chi2:9.3f}  df {df:3d}  p {'-' if p is None else format(p, '.3f')}")

for name, noise in (("lesson", 3), ("quiet", 1)):
    cover = make_picture(noise)
    n = len(cover)
    report(name, "clean", cover, 0, n)
    report(name, "MEET AT 6 (88 bits)", replace_bits(cover, message_bits()), 0, n)
    quarter = replace_bits(cover, random_bits(1152, 5))
    report(name, "1152 bits, whole picture", quarter, 0, n)
    report(name, "1152 bits, first 1152 values", quarter, 0, 1152)
    report(name, "every value hidden", replace_bits(cover, random_bits(n, 5)), 0, n)
