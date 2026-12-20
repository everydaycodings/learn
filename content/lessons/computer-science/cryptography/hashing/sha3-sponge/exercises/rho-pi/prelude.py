MASK = (1 << 64) - 1
def lane(h): return int(h, 16)  # a lane arrives as 16 hex characters
def hexlane(v): return format(v, "016x")  # and goes back as 16 hex characters
def rotl64(x, n): return ((x << n) | (x >> (64 - n))) & MASK  # turn a lane left by n bits
RHO = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14]  # turn amounts, lane (x, y) at index x + 5y
