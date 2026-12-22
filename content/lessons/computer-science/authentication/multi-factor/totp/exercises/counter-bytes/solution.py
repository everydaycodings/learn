# Write a counter as 8 bytes, the biggest byte first. 1 becomes [0, 0, 0, 0, 0, 0, 0, 1].
def counter_bytes(counter):
    out = []
    c = counter
    for _ in range(8):
        out.insert(0, c % 256)
        c //= 256
    return out
