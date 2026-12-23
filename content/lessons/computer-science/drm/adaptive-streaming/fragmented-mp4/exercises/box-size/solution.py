# Return how many bytes the box at pos takes, or -1 if its header cannot be right. The parent ends at end.
def box_size(data, pos, end):
    if end - pos < 8:
        return -1
    u32 = lambda o: data[o] * 16777216 + data[o + 1] * 65536 + data[o + 2] * 256 + data[o + 3]
    size = u32(pos)
    header = 8
    if size == 1:
        if end - pos < 16:
            return -1
        size = u32(pos + 8) * 4294967296 + u32(pos + 12)
        header = 16
    elif size == 0:
        size = end - pos
    if size < header or size > end - pos:
        return -1
    return size
