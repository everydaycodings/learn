# Return how many segments it takes to spell `bits` bits when each segment has `variants` variants (2, 4, 8, ...): each segment carries one bit for every time you can halve the variants. Round up.
def segments_needed(bits, variants):
    per = 0
    v = variants
    while v > 1:
        v //= 2
        per += 1
    return bits // per  # not finished: what if the bits do not fill the last segment?
