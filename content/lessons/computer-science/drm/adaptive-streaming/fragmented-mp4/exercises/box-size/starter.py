# Return how many bytes the box at pos takes, or -1 if its header cannot be right. The parent ends at end.
def box_size(data, pos, end):
    if end - pos < 8:
        return -1
    u32 = lambda o: data[o] * 16777216 + data[o + 1] * 65536 + data[o + 2] * 256 + data[o + 3]
    size = u32(pos)
    # not finished: what do a size of 1 and a size of 0 mean, and which sizes are impossible?
    return size
