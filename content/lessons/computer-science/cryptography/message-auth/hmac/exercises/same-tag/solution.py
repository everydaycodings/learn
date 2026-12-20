# True when the two byte lists are identical. Do not return early: look at every byte, so the time does not depend on where they differ.
def same_tag(a, b):
    diff = len(a) ^ len(b)
    for x, y in zip(a, b):
        diff |= x ^ y
    return diff == 0
