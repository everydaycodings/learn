# RS analysis, and how hiding by +1 or -1 slips past it and past the pairs test. Standard library only.
SIDE, W, H = 64, 48, 32
KEY = 20261220

def lcg(s):
    return (s * 1664525 + 1013904223) & 0xFFFFFFFF  # @note The same small generator as the picture lesson, 32 bits wide.

# @step pictures
def wave(t, period, amp):
    m = t % period
    return amp * (m if m < period // 2 else period - m) // (period // 2)  # @note A zigzag that rises and falls smoothly: neighbours are close.

def make_smooth():
    px, s = [], 1
    for y in range(SIDE):
        for x in range(SIDE):
            s = lcg(s)
            a = (s >> 24) & 1
            s = lcg(s)
            b = (s >> 24) & 1
            px.append(60 + wave(x, 40, 50) + wave(y, 28, 40) + a + b)  # @note Two gentle waves plus noise of 0, 1 or 2: a stand-in for a grey photograph.
    return px

def make_quiet():
    px, s = [], 12345
    for y in range(H):
        for x in range(W):
            s = lcg(s)
            n = (s >> 24) & 1  # @note The lesson's scene, seen by a quieter sensor: noise of 0 or 1.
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
        out.append((s >> 20) & 1)
    return out

def keyed_order(n, key):
    order, s = list(range(n)), key
    for i in range(n - 1, 0, -1):
        s = lcg(s)
        j = (s >> 8) % (i + 1)
        order[i], order[j] = order[j], order[i]
    return order  # @note The keyed spread of the picture lesson: the message is not in one block.

def replace_bits(px, bits, order):
    out = list(px)
    for i, bit in enumerate(bits):
        out[order[i]] = (out[order[i]] & 254) | bit  # @note Replacement: the last bit becomes the message bit.
    return out

def match_bits(px, bits, seed, order):
    out, s = list(px), seed
    for i, bit in enumerate(bits):
        at = order[i]
        if out[at] & 1 == bit:
            continue  # @note Already right: nothing to do.
        s = lcg(s)
        up = (s >> 24) & 1 == 1  # @note A coin: add 1 or subtract 1. Either way the last bit is right afterwards.
        if out[at] == 0:
            out[at] = 1
        elif out[at] == 255:
            out[at] = 254
        else:
            out[at] += 1 if up else -1
    return out
# @end

# @step rs
def flip1(v):
    return v ^ 1  # @note 2k and 2k+1 swap.

def flip2(v):
    return ((v + 1) ^ 1) - 1  # @note 2k-1 and 2k swap: the other way to pair the values.

def roughness(g):
    return sum(abs(g[i] - g[i - 1]) for i in range(1, len(g)))  # @note How much a group of neighbours jumps up and down.

def rs_counts(px, flip):
    rougher = smoother = 0
    for a in range(0, len(px) - 3, 4):
        g = px[a:a + 4]
        h = [g[0], flip(g[1]), flip(g[2]), g[3]]  # @note Flip the middle two values of a group of four and see whether the group gets rougher or smoother.
        if roughness(h) > roughness(g):
            rougher += 1
        elif roughness(h) < roughness(g):
            smoother += 1
    return rougher - smoother

def rs_estimate(px):
    groups = len(px) // 4
    if groups == 0:
        return None
    every = [v ^ 1 for v in px]  # @note The same picture with every last bit flipped: the second half of the evidence.
    d0, e0 = rs_counts(px, flip1) / groups, rs_counts(px, flip2) / groups
    d1, e1 = rs_counts(every, flip1) / groups, rs_counts(every, flip2) / groups
    qa, qb, qc = 2 * (d1 + d0), e0 - e1 - d1 - 3 * d0, d0 - e0  # @note Hiding a share p of the values bends these four numbers along known curves. Solving gives p.
    disc = qb * qb - 4 * qa * qc
    if abs(qa) < 1e-12 or disc < 0:
        return None
    roots = [(-qb + disc ** 0.5) / (2 * qa), (-qb - disc ** 0.5) / (2 * qa)]
    x = roots[0] if abs(roots[0]) < abs(roots[1]) else roots[1]
    return x / (x - 0.5)
# @end

# @step pairs
def pairs_ratio(px):
    h = [0] * 256
    for v in px:
        h[v] += 1
    chi2, bins = 0.0, 0
    for k in range(128):
        e = (h[2 * k] + h[2 * k + 1]) / 2
        if e < 4:
            continue
        chi2 += (h[2 * k] - e) ** 2 / e
        bins += 1
    return chi2 / (bins - 1)  # @note The pairs statistic divided by its degrees of freedom. Far above 1: pairs unequal. Near 1/2: pairs as equal as full hiding leaves them.
# @end

def show(p):
    return "    -" if p is None else f"{p:6.3f}"

grey = make_smooth()
order = keyed_order(len(grey), KEY)
print(f"smooth grey picture, {SIDE} x {SIDE}. RS estimate of the share of values that carry a hidden bit:")
print("share hidden   replace   matching")
for pct in (0, 10, 25, 50):
    bits = random_bits(len(grey) * pct // 100, 5)
    print(f"{pct:9d}%   {show(rs_estimate(replace_bits(grey, bits, order)))}   {show(rs_estimate(match_bits(grey, bits, 7, order)))}")

quiet = make_quiet()
bits = random_bits(len(quiet), 5)
print("pairs test, quiet colour picture, every value hidden (chi2 / df):")
print(f"clean      {pairs_ratio(quiet):8.3f}")
print(f"replace    {pairs_ratio(replace_bits(quiet, bits, list(range(len(quiet))))):8.3f}")
print(f"matching   {pairs_ratio(match_bits(quiet, bits, 7, list(range(len(quiet))))):8.3f}")
