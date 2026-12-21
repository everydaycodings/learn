# A spread-spectrum watermark on a grey picture. Only the standard library.
import math

W, H = 48, 32
KEY = 20261221
STRENGTH = 4
ALPHA = 1e-6
M32 = 0xFFFFFFFF


# @step picture
def make_picture():
    px, s = [], 12345
    for y in range(H):
        for x in range(W):
            s = (s * 1664525 + 1013904223) & M32
            n = (s >> 24) & 3  # @note Camera-like noise, 0 to 3, the same picture as the steganography lessons.
            r, g, b = 70 + 3 * y, 120 + 2 * y, 200 + y  # @note Sky, lighter towards the horizon.
            if (x - 36) ** 2 + (y - 8) ** 2 <= 25:
                r, g, b = 240, 200, 70  # @note The sun.
            tri = abs((x * 2) % 16 - 8)
            if y >= 20 + (tri >> 1):
                r, g, b = 50 + 2 * y - 40, 120 + (tri << 2), 60  # @note Zigzag hills.
            px.append((77 * (r + n) + 150 * (g + n) + 29 * (b + n)) >> 8)  # @note Red, green and blue become one grey value. The weights add up to 256, so the shift by 8 divides by 256.
    return px
# @end


# @step pattern
def mix32(x):
    x &= M32
    x = ((x ^ (x >> 16)) * 0x85EBCA6B) & M32  # @note A scrambler for 32-bit numbers: shifts, XORs and multiplies. It is a toy. A real mark takes its pattern from a keyed cryptographic generator.
    x = ((x ^ (x >> 13)) * 0xC2B2AE35) & M32
    return x ^ (x >> 16)


def sign(key, i):
    return 1 if mix32(key + i * 0x9E3779B9) >> 31 else -1  # @note Place i of the pattern for this key: +1 or -1. The same key always gives the same pattern, and a different key gives an unrelated one.
# @end


# @step embed
def embed(px, key, strength):
    return [min(255, max(0, v + strength * sign(key, i))) for i, v in enumerate(px)]  # @note Every grey value moves up or down by the strength. Clamping keeps it between 0 and 255.
# @end


# @step detect
def detect(px, w, h, key, ox=0, oy=0, w0=W):
    S = Q = m = 0
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            i = y * w + x
            v = 4 * px[i] - px[i - 1] - px[i + 1] - px[i - w] - px[i + w]  # @note High-pass: four times the pixel, minus its four neighbours. Smooth areas and brightness give 0, so what is left is fine grain.
            S += v * sign(key, (y + oy) * w0 + x + ox)  # @note Multiply each value by the pattern's sign and add up. A matching pattern makes every term count the same way.
            Q += v * v  # @note The sum of squares measures how big the grain is, which sets how large a chance match can be.
            m += 1
    return S, Q, m


def z_of(S, Q):
    return S / math.sqrt(Q)  # @note How many typical chance wobbles the match is above zero.
# @end


# @step threshold
def tail(z):
    t = z
    for k in range(60, 0, -1):
        t = z + k / t  # @note A continued fraction for the area under the normal curve beyond z. It is accurate from z = 3 up.
    return math.exp(-z * z / 2) / math.sqrt(2 * math.pi) / t


def threshold(alpha):
    lo, hi = 3.0, 40.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if tail(mid) > alpha:  # @note Halve the gap 60 times: lo always has a false alarm rate above alpha and hi never does.
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2
# @end


# @step attacks
def brighten(px, d):
    return [min(255, max(0, v + d)) for v in px]


def noise(px, amp):
    return [min(255, max(0, v + mix32(99 + i * 0x9E3779B9) % (2 * amp + 1) - amp)) for i, v in enumerate(px)]


def round_to(px, q):
    return [min(255, (v + q // 2) // q * q) for v in px]  # @note The lossy heart of compression: snap every value to the nearest multiple of q.


def blank_right_half(px):
    return [128 if i % W >= W // 2 else v for i, v in enumerate(px)]


def cut(px, x0, y0, cw, ch):
    return [px[y * W + x] for y in range(y0, y0 + ch) for x in range(x0, x0 + cw)]


def blur(px):
    out = px[:]
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            out[y * W + x] = (sum(px[(y + dy) * W + x + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1)) + 4) // 9  # @note Each pixel becomes the mean of itself and its eight neighbours.
    return out
# @end


def show(label, px, w=W, h=H, key=KEY, ox=0, oy=0):
    S, Q, m = detect(px, w, h, key, ox, oy)
    print(f"{label:<31}: z = {z_of(S, Q):6.2f}   score = {S / (4 * m):5.2f}")


picture = make_picture()
marked = embed(picture, KEY, STRENGTH)
print(f"picture                        : {W} x {H}, grey values {min(picture)} to {max(picture)}")
print(f"mark                           : strength {STRENGTH}, {sum(a != b for a, b in zip(picture, marked))} of {len(picture)} values changed, by {max(abs(a - b) for a, b in zip(picture, marked))}")
show("unmarked picture, right key", picture)
show("marked picture, right key", marked)
show("marked picture, wrong key", marked, key=KEY + 1)
limit = threshold(ALPHA)
print(f"limit, false alarm 1 in {round(1 / ALPHA)} : z = {limit:.2f}")
worst, above = -99.0, 0
for k in range(1000):
    S, Q, _ = detect(marked, W, H, 1000 + k * 7919)
    worst, above = max(worst, z_of(S, Q)), above + (z_of(S, Q) > limit)
print(f"1000 wrong keys                : highest z = {worst:.2f}, above the limit: {above}")
show("brightened by 20", brighten(marked, 20))
show("noise of up to 16 added", noise(marked, 16))
show("rounded to multiples of 16", round_to(marked, 16))
show("right half painted grey", blank_right_half(marked))
show("blurred", blur(marked))
cropped = cut(marked, 3, 2, 40, 24)
show("cut, offset unknown", cropped, 40, 24)
show("cut, offset known (3, 2)", cropped, 40, 24, ox=3, oy=2)
best = max((z_of(*detect(cropped, 40, 24, KEY, ox, oy)[:2]), ox, oy) for oy in range(5) for ox in range(5))
print(f"cut, 25 offsets searched       : best z = {best[0]:.2f} at ({best[1]}, {best[2]}), limit for 25 tries = {threshold(ALPHA / 25):.2f}")
