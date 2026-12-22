# Return True when two tags (lists of bytes) are equal. Look at every byte and never stop early, so the time does not show where they differ.
def same_tag(a, b):
    diff = len(a) ^ len(b)
    for x, y in zip(a, b):
        diff |= x ^ y
    return diff == 0
