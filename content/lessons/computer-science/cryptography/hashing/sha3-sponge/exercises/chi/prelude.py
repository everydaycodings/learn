MASK = (1 << 64) - 1
def lane(h): return int(h, 16)  # a lane arrives as 16 hex characters
def hexlane(v): return format(v, "016x")  # and goes back as 16 hex characters
def rotl64(x, n): return ((x << n) | (x >> (64 - n))) & MASK  # turn a lane left by n bits
