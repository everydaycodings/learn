# Given to you: added_bytes(n) is what saiz, saio and senc add to a segment of n samples.
def added_bytes(n):
    return (17 + n) + 20 + (16 + 8 * n)
